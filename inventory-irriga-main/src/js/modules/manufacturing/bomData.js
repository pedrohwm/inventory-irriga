/*
 * LISTA DE MATERIAIS: dados e regras (sem HTML)
 *
 * O item primário (ex.: Nomad) tem a lista base, com o que é comum.
 * Cada variável herda a lista base e guarda só o que acrescenta.
 * Cada linha aponta para um item do estoque. Se esse item também
 * tiver uma lista, ele funciona como submontagem (como no Frappe).
 *
 * Uma versão salva nunca é alterada: editar cria uma nova versão.
 */

const BOM_KEY = "irriga_boms_v1";
const ITEM_KEY = "irriga_inventory_items_v1"; // somente leitura aqui

function read(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || {};
    } catch (error) {
        console.error("Erro ao ler", key, error);
        return {};
    }
}

export function getInventory() {
    const data = read(ITEM_KEY);

    return {
        primaryItems: data.primaryItems || [],
        items: data.items || []
    };
}

export function getBoms() {
    return read(BOM_KEY).boms || [];
}

export function getActiveBom(itemId, boms = getBoms()) {
    return boms.find(bom => bom.itemId === itemId && bom.active) || null;
}

export function getVersions(itemId, boms = getBoms()) {
    return boms
        .filter(bom => bom.itemId === itemId)
        .sort((a, b) => b.version - a.version);
}

// Nome, unidade e situação de um item (variável ou primário).
export function describeItem(itemId, inventory = getInventory()) {
    const variable = inventory.items.find(item => item.id === itemId);
    const primary = inventory.primaryItems.find(item =>
        item.id === (variable ? variable.primaryItemId : itemId)
    );

    if (!variable && !primary) {
        return { name: "Item removido do estoque", unit: "UN", integer: false, missing: true };
    }

    const unit = primary?.unit || "UN";

    return {
        name: variable ? `${primary?.name || "?"} / ${variable.name}` : primary.name,
        unit,
        integer: unit === "UN",
        missing: false
    };
}

// Podem ser componentes: itens (variáveis) e itens primários ativos.
// Ficam de fora o próprio produto e o primário dele, que já é herdado.
export function getComponentOptions(productId, inventory = getInventory()) {
    const parentId = inventory.items.find(item => item.id === productId)?.primaryItemId;
    const options = list => list
        .filter(item => item.active !== false && item.id !== productId && item.id !== parentId)
        .map(item => ({ id: item.id, ...describeItem(item.id, inventory) }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

    return {
        primaryItems: options(inventory.primaryItems),
        items: options(inventory.items)
    };
}

// Lista base herdada por uma variável (null para itens primários).
export function getBaseBom(itemId, boms = getBoms(), inventory = getInventory()) {
    const variable = inventory.items.find(item => item.id === itemId);

    return variable ? getActiveBom(variable.primaryItemId, boms) : null;
}

// Materiais de um item: os da lista base mais os próprios.
export function getEffectiveLines(itemId, boms = getBoms(), inventory = getInventory()) {
    return [
        ...(getBaseBom(itemId, boms, inventory)?.lines || []),
        ...(getActiveBom(itemId, boms)?.lines || [])
    ];
}

// Verdadeiro se "componentId" é, ou contém em algum nível, o "productId".
// Se o produto é um primário, suas variáveis também o contêm.
export function createsCycle(productId, componentId, boms = getBoms(), seen = new Set()) {
    const parentId = getInventory().items.find(item => item.id === componentId)?.primaryItemId;

    if (componentId === productId || parentId === productId) return true;
    if (seen.has(componentId)) return false;

    seen.add(componentId);

    return getEffectiveLines(componentId, boms).some(line =>
        createsCycle(productId, line.itemId, boms, seen)
    );
}

// Total de materiais básicos, abrindo todas as submontagens.
export function explodeLines(lines, multiplier = 1, boms = getBoms(), totals = new Map(), path = new Set()) {
    lines.forEach(line => {
        const quantity = line.quantity * multiplier;
        const sub = getEffectiveLines(line.itemId, boms);

        if (sub.length && !path.has(line.itemId)) {
            path.add(line.itemId);
            explodeLines(sub, quantity, boms, totals, path);
            path.delete(line.itemId);
        } else {
            totals.set(line.itemId, (totals.get(line.itemId) || 0) + quantity);
        }
    });

    return totals;
}

export function validateBom(itemId, lines, boms = getBoms(), inventory = getInventory()) {
    if (!itemId) return "Escolha o produto da lista.";

    const parentId = inventory.items.find(item => item.id === itemId)?.primaryItemId;

    if (parentId && lines.some(line => line.itemId === parentId)) {
        return "A lista base já é herdada: remova o item primário do próprio produto.";
    }

    // Uma variável pode ser igual à base; sem base, a lista não pode ser vazia.
    if (!lines.length && !getBaseBom(itemId, boms, inventory)) {
        return "Adicione pelo menos um material.";
    }

    const used = new Set();

    for (const line of lines) {
        if (!line.itemId) return "Há uma linha sem material selecionado.";

        const item = describeItem(line.itemId, inventory);

        if (item.missing) return "Remova os materiais que não existem mais no estoque.";
        if (used.has(line.itemId)) return `Material repetido: ${item.name}.`;
        if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
            return `Informe uma quantidade maior que zero para ${item.name}.`;
        }
        if (item.integer && !Number.isInteger(line.quantity)) {
            return `${item.name} é contado em unidades: use um número inteiro.`;
        }
        if (createsCycle(itemId, line.itemId, boms)) {
            return `${item.name} contém o próprio produto (referência circular).`;
        }

        used.add(line.itemId);
    }

    return null;
}

// Salva como nova versão ativa. Retorna uma mensagem de erro ou null.
export function saveNewVersion(itemId, lines, notes) {
    const boms = getBoms();
    const error = validateBom(itemId, lines, boms);

    if (error) return error;

    const version = 1 + Math.max(0, ...getVersions(itemId, boms).map(bom => bom.version));

    boms.forEach(bom => {
        if (bom.itemId === itemId) bom.active = false;
    });

    boms.push({
        id: crypto.randomUUID(),
        itemId,
        version,
        active: true,
        lines: lines.map(({ itemId, quantity }) => ({ itemId, quantity })),
        notes,
        createdAt: new Date().toISOString()
    });

    try {
        localStorage.setItem(BOM_KEY, JSON.stringify({ boms }));
    } catch (error) {
        console.error(error);
        return "Não foi possível salvar no navegador.";
    }

    return null;
}
