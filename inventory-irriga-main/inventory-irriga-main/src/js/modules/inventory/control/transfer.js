import {
    getActiveWarehouses,
    registerWarehouseMovements
} from "../inventory.js";

import {
    renderTransferModal,
    initializeTransferModalEvents
} from "./transferModal.js";


const MOVEMENT_STORAGE_KEY = "irriga_inventory_movements_v1";
const ITEM_STORAGE_KEY = "irriga_inventory_items_v1";

const TRANSFER_STYLES_ID = "transfer-page-styles";


/* =========================================================
   1. DADOS
========================================================= */

function createId() {
    return crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function normalizePhysicalId(value) {
    return String(value ?? "").trim().toUpperCase();
}

function getMovements() {
    try {
        const saved = localStorage.getItem(MOVEMENT_STORAGE_KEY);
        return saved ? JSON.parse(saved) : [];
    } catch (error) {
        console.error("Erro ao carregar movimentações:", error);
        return [];
    }
}

function saveMovements(movements) {
    localStorage.setItem(
        MOVEMENT_STORAGE_KEY,
        JSON.stringify(movements)
    );
}

function getItemData() {
    try {
        const saved = localStorage.getItem(ITEM_STORAGE_KEY);

        if (!saved) {
            return {
                primaryItems: [],
                items: [],
                physicalUnits: []
            };
        }

        const data = JSON.parse(saved);

        return {
            primaryItems: data.primaryItems || [],
            items: data.items || [],
            physicalUnits: data.physicalUnits || []
        };
    } catch (error) {
        console.error("Erro ao carregar itens:", error);

        return {
            primaryItems: [],
            items: [],
            physicalUnits: []
        };
    }
}

function getIdentificationMode(item, primary) {
    const savedMode =
        item.schemaSnapshot?.identificationMode ||
        primary.identificationMode ||
        item.identificationMode;

    if (["individual", "lot", "none"].includes(savedMode)) {
        return savedMode;
    }

    // Compatibilidade com cadastros anteriores.
    if (
        item.schemaSnapshot?.controlType === "individual" ||
        primary.controlType === "individual"
    ) {
        return "individual";
    }

    if (
        item.schemaSnapshot?.identification === "required" ||
        primary.identification === "required"
    ) {
        return "lot";
    }

    return "none";
}

function getAvailableItems() {
    const data = getItemData();

    return data.items
        .filter(item => item.active !== false)
        .map(item => {
            const primary = data.primaryItems.find(
                record => record.id === item.primaryItemId
            );

            if (!primary || primary.active === false) {
                return null;
            }

            const identificationMode = getIdentificationMode(
                item,
                primary
            );

            return {
                id: item.id,
                name: item.name,
                primaryItemId: primary.id,
                unit: item.schemaSnapshot?.unit || primary.unit || "UN",
                identificationMode,
                controlType: identificationMode === "individual"
                    ? "individual"
                    : "quantity"
            };
        })
        .filter(Boolean);
}

function getWarehouseName(warehouseId) {
    const warehouse = getActiveWarehouses().find(
        item => item.id === warehouseId
    );

    return warehouse?.name || "Armazém não disponível";
}


/* =========================================================
   2. IDENTIFICAÇÃO FÍSICA
========================================================= */

function findPhysicalUnit(itemId, physicalId) {
    const data = getItemData();
    const normalizedId = normalizePhysicalId(physicalId);

    if (!normalizedId) return null;

    const item = data.items.find(
        record => record.id === itemId
    );

    if (!item) return null;

    // Identificação armazenada diretamente na variável.
    if (
        normalizePhysicalId(item.physicalId) === normalizedId
    ) {
        return {
            id: item.id,
            itemId: item.id,
            variableItemId: item.id,
            physicalId: item.physicalId,
            identificationType:
                item.schemaSnapshot?.identificationMode ||
                item.identificationMode ||
                "individual",
            active: item.active !== false
        };
    }

    const unit = data.physicalUnits.find(record => {
        const belongsToItem =
            record.itemId === itemId ||
            record.variableItemId === itemId;

        const matchesId =
            normalizePhysicalId(record.physicalId) === normalizedId;

        return belongsToItem && matchesId;
    });

    if (unit) return unit;

    if (Array.isArray(item.units)) {
        return item.units.find(record =>
            normalizePhysicalId(record.physicalId) === normalizedId
        ) || null;
    }

    return null;
}


/* =========================================================
   3. SALDO POR LOCALIZAÇÃO E IDENTIFICAÇÃO
========================================================= */

// Sem physicalId, retorna o saldo total do item no armazém.
// Com physicalId, retorna somente o saldo daquela unidade ou lote.
export function getItemWarehouseBalance(
    itemId,
    warehouseId,
    physicalId = null
) {
    const movements = getMovements();
    const normalizedId = normalizePhysicalId(physicalId);

    let balance = 0;

    movements.forEach(movement => {
        if (movement.itemId !== itemId) return;

        if (normalizedId) {
            if (
                normalizePhysicalId(movement.physicalId) !== normalizedId
            ) {
                return;
            }
        }

        const quantity = Number(movement.quantity) || 0;

        if (movement.destinationWarehouseId === warehouseId) {
            balance += quantity;
        }

        if (movement.originWarehouseId === warehouseId) {
            balance -= quantity;
        }
    });

    return Number(balance.toFixed(4));
}

function getPhysicalUnitLastMovement(itemId, physicalId) {
    const normalizedId = normalizePhysicalId(physicalId);

    if (!normalizedId) return null;

    return getMovements()
        .filter(movement =>
            movement.itemId === itemId &&
            normalizePhysicalId(movement.physicalId) === normalizedId
        )
        .sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        )[0] || null;
}


/* =========================================================
   4. ESTILOS
========================================================= */

function injectTransferStyles() {
    if (document.getElementById(TRANSFER_STYLES_ID)) return;

    const style = document.createElement("style");
    style.id = TRANSFER_STYLES_ID;

    style.textContent = `
        .transfer-page {
            width: 100%;
            min-width: 0;
        }

        .transfer-description {
            margin: 0 0 22px;
            color: #718096;
            font-size: 13px;
        }

        .transfer-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 18px;
        }

        .transfer-toolbar h2 {
            margin: 0;
            color: #263445;
            font-size: 16px;
            font-weight: 600;
        }

        .transfer-button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 36px;
            padding: 0 14px;
            border: 1px solid #1677FF;
            border-radius: 6px;
            background: #1677FF;
            color: #FFFFFF;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
        }

        .transfer-button:hover {
            background: #0868E8;
        }

        .transfer-table-wrapper {
            width: 100%;
            overflow-x: auto;
            background: #FFFFFF;
            border: 1px solid #E8EDF3;
            border-radius: 8px;
        }

        .transfer-table {
            width: 100%;
            min-width: 850px;
            border-collapse: collapse;
            table-layout: fixed;
        }

        .transfer-table th {
            padding: 14px 16px;
            background: #F8FAFC;
            color: #718096;
            font-size: 12px;
            font-weight: 600;
            text-align: left;
            white-space: nowrap;
            border-bottom: 1px solid #E8EDF3;
        }

        .transfer-table td {
            padding: 15px 16px;
            color: #263445;
            font-size: 13px;
            border-bottom: 1px solid #E8EDF3;
            vertical-align: middle;
        }

        .transfer-table tbody tr:last-child td {
            border-bottom: none;
        }

        .transfer-table tbody tr:hover {
            background: #F8FAFC;
        }

        .transfer-col-type { width: 17%; }
        .transfer-col-product { width: 31%; }
        .transfer-col-location { width: 23%; }
        .transfer-col-date { width: 15%; }
        .transfer-col-quantity { width: 14%; }

        .transfer-product {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 4px;
        }

        .transfer-product-name {
            color: #263445;
            font-weight: 600;
        }

        .transfer-product-id {
            color: #718096;
            font-size: 12px;
        }

        .transfer-location {
            display: flex;
            align-items: center;
            gap: 7px;
            white-space: nowrap;
        }

        .transfer-location-arrow {
            color: #1677FF;
        }

        .transfer-quantity {
            font-weight: 600;
            white-space: nowrap;
        }

        .transfer-empty {
            padding: 42px 20px !important;
            text-align: center;
            color: #718096 !important;
        }

        @media (max-width: 700px) {
            .transfer-toolbar {
                align-items: flex-start;
                flex-direction: column;
            }
        }
    `;

    document.head.appendChild(style);
}


/* =========================================================
   5. RENDERIZAÇÃO
========================================================= */

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(date);
}

function getMovementLabel(type) {
    const labels = {
        entry: "Entrada",
        exit: "Saída",
        transfer: "Transferência",
        possession: "Posse"
    };

    return labels[type] || type;
}

export function renderTransfer() {
    injectTransferStyles();

    const movements = getMovements()
        .slice()
        .sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

    const warehouses = getActiveWarehouses();
    const items = getAvailableItems();

    const rows = movements.length
        ? movements.map(movement => `
            <tr>
                <td>${escapeHTML(getMovementLabel(movement.type))}</td>

                <td>
                    <div class="transfer-product">
                        <span class="transfer-product-name">
                            ${escapeHTML(movement.itemName)}
                        </span>

                        ${movement.physicalId
                            ? `<span class="transfer-product-id">
                                ${movement.identificationMode === "lot"
                                    ? "Lote:"
                                    : "ID:"
                                }
                                ${escapeHTML(movement.physicalId)}
                               </span>`
                            : ""
                        }
                    </div>
                </td>

                <td>
                    <div class="transfer-location">
                        <span>
                            ${escapeHTML(movement.originName || "Externo")}
                        </span>

                        <span class="transfer-location-arrow">→</span>

                        <span>
                            ${escapeHTML(
                                movement.destinationName ||
                                movement.recipient ||
                                "Externo"
                            )}
                        </span>
                    </div>
                </td>

                <td>${escapeHTML(formatDate(movement.date))}</td>

                <td>
                    <span class="transfer-quantity">
                        ${escapeHTML(movement.quantity)}
                        ${escapeHTML(movement.unit)}
                    </span>
                </td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5" class="transfer-empty">
                    Nenhuma movimentação registrada.
                </td>
            </tr>
        `;

    return `
        <section class="transfer-page">

            <p class="transfer-description">
                Acompanhe as entradas, saídas, transferências
                e registros de posse do inventário.
            </p>

            <div class="transfer-toolbar">
                <h2>Histórico de movimentações</h2>

                <button
                    type="button"
                    class="transfer-button"
                    data-action="open-transfer-modal"
                >
                    + Nova movimentação
                </button>
            </div>

            <div class="transfer-table-wrapper">
                <table class="transfer-table">
                    <thead>
                        <tr>
                            <th class="transfer-col-type">Tipo de movimentação</th>
                            <th class="transfer-col-product">Produto / ID</th>
                            <th class="transfer-col-location">De onde → Para onde</th>
                            <th class="transfer-col-date">Data</th>
                            <th class="transfer-col-quantity">Quantidade</th>
                        </tr>
                    </thead>

                    <tbody>${rows}</tbody>
                </table>
            </div>

            ${renderTransferModal({
                warehouses,
                items
            })}

        </section>
    `;
}


/* =========================================================
   6. VALIDAÇÃO DE IDENTIFICAÇÃO E POSSE
========================================================= */

function validatePhysicalIdentification(item, values) {
    const mode = item.identificationMode;

    // Sem identificação ou identificação por lote:
    // não exige ID na movimentação.
    if (mode !== "individual") {
        return {
            success: true,
            physicalId: null
        };
    }

    const physicalId = normalizePhysicalId(values.physicalId);

    if (!physicalId) {
        return {
            success: false,
            message: "Informe o ID físico da unidade."
        };
    }

    const physicalUnit = findPhysicalUnit(
        item.id,
        physicalId
    );

    if (!physicalUnit || physicalUnit.active === false) {
        return {
            success: false,
            message: "O ID físico não foi encontrado no cadastro deste item."
        };
    }

    return {
        success: true,
        physicalId
    };
}

function validatePossession(values, item, origin, quantity) {
    const receiver = String(
        values.possessionReceiver || ""
    ).trim();

    const responsible = String(
        values.possessionResponsible || ""
    ).trim();

    if (!origin) {
        return {
            success: false,
            message: "Selecione o armazém de origem."
        };
    }

    if (!receiver) {
        return {
            success: false,
            message: "Informe quem receberá a posse."
        };
    }

    if (!responsible) {
        return {
            success: false,
            message: "Informe o responsável pela entrega."
        };
    }

    const identification = validatePhysicalIdentification(
        item,
        values
    );

    if (!identification.success) {
        return identification;
    }

    const physicalId = identification.physicalId;

    if (item.identificationMode === "individual") {
        const lastMovement = getPhysicalUnitLastMovement(
            item.id,
            physicalId
        );

        if (lastMovement?.type === "possession") {
            return {
                success: false,
                message:
                    `Este ID já está em posse de ` +
                    `${lastMovement.recipient || "outra pessoa"}.`
            };
        }
    }

    const available = getItemWarehouseBalance(
        item.id,
        origin.id,
        physicalId
    );

    if (quantity > available) {
        return {
            success: false,
            message:
                `Saldo insuficiente. Disponível: ${available} ${item.unit}.`
        };
    }

    return {
        success: true,
        physicalId
    };
}


/* =========================================================
   7. SALVAR MOVIMENTAÇÃO
========================================================= */

function saveTransfer(values) {
    const type = values.type;

    const item = getAvailableItems().find(
        record => record.id === values.itemId
    );

    if (!item) {
        return {
            success: false,
            message: "O item selecionado não está disponível."
        };
    }

    if (!["entry", "exit", "transfer", "possession"].includes(type)) {
        return {
            success: false,
            message: "Tipo de movimentação inválido."
        };
    }

    const individual = item.identificationMode === "individual";
    const quantity = individual ? 1 : Number(values.quantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
        return {
            success: false,
            message: "Informe uma quantidade válida."
        };
    }

    const identification = validatePhysicalIdentification(
        item,
        values
    );

    if (!identification.success) {
        return identification;
    }

    const physicalId = identification.physicalId;

    const warehouses = getActiveWarehouses();

    const origin = type !== "entry"
        ? warehouses.find(
            warehouse => warehouse.id === values.origin
        )
        : null;

    const destination = type !== "exit" && type !== "possession"
        ? warehouses.find(
            warehouse => warehouse.id === values.destination
        )
        : null;

    if (type !== "entry" && !origin) {
        return {
            success: false,
            message: "Selecione um armazém de origem ativo."
        };
    }

    if (
        type !== "exit" &&
        type !== "possession" &&
        !destination
    ) {
        return {
            success: false,
            message: "Selecione um armazém de destino ativo."
        };
    }

    if (
        type === "transfer" &&
        origin.id === destination.id
    ) {
        return {
            success: false,
            message: "A origem e o destino precisam ser diferentes."
        };
    }

    if (type === "exit" && !String(values.external || "").trim()) {
        return {
            success: false,
            message: "Informe o destinatário da saída."
        };
    }

    if (type === "transfer") {
        if (
            !String(values.sender || "").trim() ||
            !String(values.receiver || "").trim()
        ) {
            return {
                success: false,
                message:
                    "Informe os responsáveis pelo envio e recebimento."
            };
        }
    }

    if (type === "possession") {
        const validation = validatePossession(
            values,
            item,
            origin,
            quantity
        );

        if (!validation.success) {
            return validation;
        }
    }

    // Entrada, saída, transferência e posse respeitam o saldo
    // da unidade ou lote identificado, quando houver ID.
    if (["exit", "transfer", "possession"].includes(type)) {
        const available = getItemWarehouseBalance(
            item.id,
            origin.id,
            physicalId
        );

        if (quantity > available) {
            return {
                success: false,
                message:
                    `Saldo insuficiente. Disponível: ${available} ${item.unit}.`
            };
        }
    }

    const id = createId();
    const now = new Date().toISOString();

    const recipient = type === "possession"
        ? String(values.possessionReceiver || "").trim()
        : String(values.external || "").trim();

    const movement = {
        id,
        type,
        itemId: item.id,
        itemName: item.name,
        quantity,
        unit: item.unit,

        identificationMode: item.identificationMode,
        physicalId,

        originWarehouseId: origin?.id || null,
        destinationWarehouseId: destination?.id || null,

        originName: origin?.name || "",

        destinationName: type === "possession"
            ? recipient
            : destination?.name || "",

        recipient,

        sender: String(
            values.sender || values.possessionResponsible || ""
        ).trim(),

        receiver: String(values.receiver || "").trim(),

        possessionResponsible: String(
            values.possessionResponsible || ""
        ).trim(),

        observation: String(
            values.observation || ""
        ).trim(),

        date: now
    };

    const warehouseEvents = [];

    if (type === "entry") {
        warehouseEvents.push({
            warehouseId: destination.id,
            type: "entry",
            itemId: item.id,
            item: item.name,
            quantity,
            unit: item.unit,
            physicalId,
            movementId: id,
            description:
                `Entrada de ${quantity} ${item.unit} de ${item.name}` +
                `${physicalId ? ` (${physicalId})` : ""}.`
        });
    }

    if (type === "exit") {
        warehouseEvents.push({
            warehouseId: origin.id,
            type: "exit",
            itemId: item.id,
            item: item.name,
            quantity,
            unit: item.unit,
            physicalId,
            movementId: id,
            description:
                `Saída de ${quantity} ${item.unit} de ${item.name}` +
                `${physicalId ? ` (${physicalId})` : ""} ` +
                `para ${recipient}.`
        });
    }

    if (type === "transfer") {
        warehouseEvents.push(
            {
                warehouseId: origin.id,
                type: "transfer_out",
                itemId: item.id,
                item: item.name,
                quantity,
                unit: item.unit,
                physicalId,
                relatedWarehouse: destination.name,
                relatedWarehouseId: destination.id,
                transferId: id,
                movementId: id,
                description:
                    `Envio de ${quantity} ${item.unit} de ${item.name}` +
                    `${physicalId ? ` (${physicalId})` : ""} ` +
                    `para ${destination.name}.`
            },
            {
                warehouseId: destination.id,
                type: "transfer_in",
                itemId: item.id,
                item: item.name,
                quantity,
                unit: item.unit,
                physicalId,
                relatedWarehouse: origin.name,
                relatedWarehouseId: origin.id,
                transferId: id,
                movementId: id,
                description:
                    `Recebimento de ${quantity} ${item.unit} de ${item.name}` +
                    `${physicalId ? ` (${physicalId})` : ""} ` +
                    `de ${origin.name}.`
            }
        );
    }

    if (type === "possession") {
        warehouseEvents.push({
            warehouseId: origin.id,
            type: "exit",
            itemId: item.id,
            item: item.name,
            quantity,
            unit: item.unit,
            physicalId,
            movementId: id,
            relatedWarehouse: recipient,
            description:
                `Entrega de posse de ${quantity} ${item.unit} de ` +
                `${item.name}${physicalId ? ` (${physicalId})` : ""} ` +
                `para ${recipient}. ` +
                `Responsável: ${movement.possessionResponsible}.`
        });
    }

    // Primeiro registra os eventos nos armazéns.
    const warehouseResult = registerWarehouseMovements(
        warehouseEvents
    );

    if (!warehouseResult.success) {
        return warehouseResult;
    }

    // Depois grava a movimentação central.
    const movements = getMovements();
    movements.push(movement);
    saveMovements(movements);

    return {
        success: true,
        message: type === "possession"
            ? "Posse registrada com sucesso."
            : "Movimentação registrada."
    };
}


/* =========================================================
   8. EVENTOS DA PÁGINA
========================================================= */

export function initializeTransferEvents(container) {
    if (!container) return;

    const openButton = container.querySelector(
        '[data-action="open-transfer-modal"]'
    );

    openButton?.addEventListener("click", () => {
        const modal = container.querySelector(
            '[data-modal="transfer"]'
        );

        if (!modal) return;

        modal.hidden = false;

        initializeTransferModalEvents(modal, {
            getBalance: getItemWarehouseBalance,

            onSave: saveTransfer,

            onComplete: () => {
                container.innerHTML = renderTransfer();
                initializeTransferEvents(container);
            }
        });
    });
}