/*
 * MOVIMENTAÇÃO: dados e regras (sem HTML)
 *
 * O saldo nunca é gravado: ele é calculado a partir das movimentações.
 * Uma movimentação salva não é editada nem apagada.
 */

import { registerWarehouseMovement } from "../armazens/armazens.js";

const MOVEMENT_KEY = "irriga_movements_v1";
const ITEM_KEY = "irriga_inventory_items_v1";
const WAREHOUSE_KEY = "irriga_warehouses_v1";

export const TYPE_LABELS = {
    entry: "Entrada",
    exit: "Saída",
    transfer: "Transferência",
    ownership: "Envio para posse"
};

function readStorage(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || {};
    } catch (error) {
        console.error("Erro ao ler", key, error);
        return {};
    }
}

export function listMovements() {
    return readStorage(MOVEMENT_KEY).movements || [];
}

// Itens variáveis e itens primários que não têm variáveis.
export function getItemOptions() {
    const { primaryItems = [], items = [] } = readStorage(ITEM_KEY);

    const variables = items
        .filter(item => item.active !== false)
        .map(item => {
            const primary = primaryItems.find(p => p.id === item.primaryItemId);

            return {
                id: item.id,
                name: `${primary?.name || "?"} / ${item.name}`,
                unit: primary?.unit || "UN"
            };
        });

    const singles = primaryItems
        .filter(primary =>
            primary.active !== false &&
            !items.some(item => item.primaryItemId === primary.id)
        )
        .map(primary => ({
            id: primary.id,
            name: primary.name,
            unit: primary.unit || "UN"
        }));

    return [...variables, ...singles];
}

export function getWarehouseOptions() {
    const { companies = [], warehouses = [] } = readStorage(WAREHOUSE_KEY);

    return warehouses
        .filter(item => item.active !== false && !item.deletedAt)
        .map(item => {
            const company = companies.find(c => c.id === item.companyId);

            return { id: item.id, name: `${company?.name || "?"} / ${item.name}` };
        });
}

export function getBalance(itemId, warehouseId) {
    const total = listMovements()
        .filter(movement => movement.itemId === itemId)
        .reduce((sum, movement) => {
            if (movement.destinationId === warehouseId) return sum + movement.quantity;
            if (movement.originId === warehouseId) return sum - movement.quantity;
            return sum;
        }, 0);

    return Math.round(total * 10000) / 10000;
}

// Retorna uma mensagem de erro, ou null se salvou.
export function saveMovement(values) {
    const { type } = values;

    if (!TYPE_LABELS[type]) return "Selecione o tipo de movimentação.";

    const item = getItemOptions().find(option => option.id === values.item);

    if (!item) return "Selecione o item.";

    const quantity = Number(values.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
        return "Informe uma quantidade maior que zero.";
    }

    if (item.unit === "UN" && !Number.isInteger(quantity)) {
        return "Este item é contado em unidades: use um número inteiro.";
    }

    const warehouses = getWarehouseOptions();
    // Na entrada o remetente pode ser um armazém; na saída, o destinatário.
    const originValue = type === "entry" ? values.sender : values.origin;
    const destinationValue = type === "exit" ? values.recipient
        : type === "ownership" ? null
            : values.destination;

    const origin = warehouses.find(option => option.id === originValue);
    const destination = warehouses.find(option => option.id === destinationValue);

    if (type !== "entry" && !origin) return "Selecione o armazém de origem.";

    if ((type === "entry" || type === "transfer") && !destination) {
        return "Selecione o armazém de destino.";
    }

    if (origin && destination && origin.id === destination.id) {
        return "A origem e o destino devem ser diferentes.";
    }

    const text = name => String(values[name] || "").trim();

    // Nome de quem está fora dos armazéns cadastrados.
    const partner = name => values[name] === "__other__" ? text(`${name}Other`) : "";

    if (type === "entry" && !origin && !partner("sender")) return "Informe o remetente.";

    if (type === "exit" && !destination && !partner("recipient")) return "Informe o destinatário.";

    const required = {
        entry: [],
        exit: [],
        transfer: [["sentBy", "o responsável pelo envio"], ["receivedBy", "o responsável pelo recebimento"]],
        ownership: [["representative", "o representante"], ["sentBy", "o responsável pelo envio"], ["receivedBy", "o responsável pelo recebimento"]]
    };

    const missing = required[type].find(([name]) => !text(name));

    if (missing) return `Informe ${missing[1]}.`;

    if (origin) {
        const balance = getBalance(item.id, origin.id);

        if (quantity > balance) {
            return `Saldo insuficiente em ${origin.name}. Disponível: ${balance} ${item.unit}.`;
        }
    }

    const movement = {
        id: crypto.randomUUID(),
        type,
        itemId: item.id,
        itemName: item.name,
        unit: item.unit,
        quantity,
        originId: origin?.id || null,
        destinationId: destination?.id || null,
        originName: origin?.name || partner("sender"),
        destinationName: destination?.name
            || (type === "ownership" ? text("representative") : partner("recipient")),
        sentBy: text("sentBy"),
        receivedBy: text("receivedBy"),
        createdAt: new Date().toISOString()
    };

    try {
        localStorage.setItem(
            MOVEMENT_KEY,
            JSON.stringify({ movements: [movement, ...listMovements()] })
        );
    } catch (error) {
        console.error(error);
        return "Não foi possível salvar no navegador.";
    }

    addToWarehouseHistory(movement);

    return null;
}

function addToWarehouseHistory(movement) {
    const register = (warehouseId, type, relatedWarehouse) =>
        registerWarehouseMovement(warehouseId, {
            type,
            item: movement.itemName,
            quantity: movement.quantity,
            relatedWarehouse,
            transferId: movement.id
        });

    const { originId, destinationId, originName, destinationName } = movement;

    if (originId && destinationId) {
        register(originId, "transfer_out", destinationName);
        register(destinationId, "transfer_in", originName);
    } else if (destinationId) {
        register(destinationId, "entry", "");
    } else {
        register(originId, "exit", "");
    }
}

// Saldo de cada item em um armazém (só o que é diferente de zero).
export function getWarehouseBalances(warehouseId) {
    const items = new Map();

    listMovements()
        .filter(movement =>
            movement.originId === warehouseId ||
            movement.destinationId === warehouseId
        )
        .forEach(movement => {
            // A lista vem da mais nova para a mais antiga.
            if (!items.has(movement.itemId)) {
                items.set(movement.itemId, {
                    name: movement.itemName,
                    unit: movement.unit
                });
            }
        });

    return [...items]
        .map(([itemId, item]) => ({
            ...item,
            quantity: getBalance(itemId, warehouseId)
        }))
        .filter(item => item.quantity !== 0)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
