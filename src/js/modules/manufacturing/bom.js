/*
 * LISTA DE MATERIAIS: telas e eventos
 * Os atributos usam o prefixo "data-bom" para não colidir com o Estoque.
 */

import {
    getInventory,
    getBoms,
    getActiveBom,
    getBaseBom,
    getEffectiveLines,
    getVersions,
    describeItem,
    getComponentOptions,
    explodeLines,
    saveNewVersion
} from "./bomData.js";

let view = "list";
let draft = null;       // { itemId, lines, notes }
let search = "";

function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
}

const number = value => value.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const matches = text => text.toLowerCase().includes(search.trim().toLowerCase());

// Valores dos parâmetros técnicos (comunicação, sensores etc.).
function summary(item) {
    return (item.schemaSnapshot?.technicalFields || [])
        .map(field => [field.label, item.attributes?.[field.id]])
        .filter(([, value]) => value)
        .map(([label, value]) => `${label}: ${value}`)
        .join(" · ");
}

function renderRows() {
    const { primaryItems, items } = getInventory();
    const boms = getBoms();

    const sections = primaryItems.map(primary => {
        const variables = items.filter(item =>
            item.primaryItemId === primary.id && item.active !== false
        );
        const visible = variables.filter(item =>
            matches(`${primary.name} ${item.name} ${summary(item)}`)
        );

        if (!visible.length) return "";

        const done = variables.filter(item => getActiveBom(item.id, boms)).length;
        const base = getActiveBom(primary.id, boms);

        return `
            <section class="bom-card">
                <h3>${esc(primary.name)}
                    <small>${done} de ${variables.length} com lista própria</small>
                </h3>
                <button type="button" class="item-primary-button"
                    data-bom="open" data-id="${esc(primary.id)}">
                    ${base ? `Lista base v${base.version} · ${base.lines.length} materiais` : "Criar lista base"}
                </button>
                <table class="bom-table">
                    ${visible.map(item => {
                        const bom = getActiveBom(item.id, boms);

                        return `
                            <tr>
                                <td><strong>${esc(item.name)}</strong><br><small>${esc(summary(item))}</small></td>
                                <td>${bom
                                    ? `v${bom.version} · ${!base ? `${bom.lines.length} materiais`
                                        : bom.lines.length ? `base + ${bom.lines.length}` : "só a lista base"}`
                                    : base ? "Só a lista base"
                                    : '<span class="bom-missing">Sem lista</span>'}</td>
                                <td class="bom-actions">
                                    <button type="button" class="item-secondary-button"
                                        data-bom="open" data-id="${esc(item.id)}">
                                        ${bom ? "Abrir" : "Criar lista"}
                                    </button>
                                </td>
                            </tr>`;
                    }).join("")}
                </table>
            </section>`;
    }).join("");

    // Primários sem variáveis que têm lista (criada pelo botão).
    const singles = primaryItems.filter(primary =>
        !items.some(item => item.primaryItemId === primary.id)
        && getActiveBom(primary.id, boms)
        && matches(primary.name)
    );

    const singlesSection = singles.length ? `
        <section class="bom-card">
            <h3>Outras listas</h3>
            <table class="bom-table">
                ${singles.map(primary => {
                    const bom = getActiveBom(primary.id, boms);

                    return `
                        <tr>
                            <td><strong>${esc(primary.name)}</strong></td>
                            <td>v${bom.version} · ${bom.lines.length} materiais</td>
                            <td class="bom-actions">
                                <button type="button" class="item-secondary-button"
                                    data-bom="open" data-id="${esc(primary.id)}">Abrir</button>
                            </td>
                        </tr>`;
                }).join("")}
            </table>
        </section>` : "";

    return sections + singlesSection || `<p>Nenhuma variável encontrada. Cadastre itens em Estoque › Itens.</p>`;
}

// Seletor do produto, usado quando a lista é criada pelo botão.
function renderProductSelect(inventory) {
    const group = (label, list) => `
        <optgroup label="${label}">
            ${list.filter(item => item.active !== false).map(item => `
                <option value="${esc(item.id)}" ${item.id === draft.itemId ? "selected" : ""}>
                    ${esc(describeItem(item.id, inventory).name)}
                </option>`).join("")}
        </optgroup>`;

    return `
        <label>Produto (o que será montado)
            <select class="bom-input" data-bom-field="product">
                <option value="">Selecione...</option>
                ${group("Itens primários", inventory.primaryItems)}
                ${group("Itens", inventory.items)}
            </select>
        </label>`;
}

function renderList() {
    return `
        <button type="button" class="item-primary-button" data-bom="new">
            + Nova lista de materiais
        </button>
        <input type="search" class="bom-input" data-bom-field="search"
            aria-label="Buscar por modelo, variável, sensor ou comunicação"
            placeholder="Buscar por modelo, variável, sensor ou comunicação"
            value="${esc(search)}">
        <div id="bom-rows">${renderRows()}</div>`;
}

function renderEditor() {
    const inventory = getInventory();
    const boms = getBoms();
    const product = describeItem(draft.itemId, inventory);
    const options = getComponentOptions(draft.itemId, inventory);
    const optionGroup = (label, list, selected) => `
        <optgroup label="${label}">
            ${list.map(option => `
                <option value="${esc(option.id)}" ${option.id === selected ? "selected" : ""}>
                    ${esc(option.name)}${getEffectiveLines(option.id, boms, inventory).length ? " (submontagem)" : ""}
                </option>`).join("")}
        </optgroup>`;
    const versions = getVersions(draft.itemId, boms);
    const isBase = inventory.primaryItems.some(item => item.id === draft.itemId)
        && inventory.items.some(item => item.primaryItemId === draft.itemId);
    const base = getBaseBom(draft.itemId, boms, inventory);

    // Outras listas que podem servir de ponto de partida.
    const sources = isBase ? [] : boms.filter(bom =>
        bom.active && bom.itemId !== draft.itemId
        && inventory.items.some(item => item.id === bom.itemId)
    );

    return `
        <button type="button" class="item-secondary-button" data-bom="back">← Voltar</button>

        <section class="bom-card">
            ${draft.picking ? renderProductSelect(inventory) : ""}

            <h3>${esc(draft.itemId ? product.name : "Nova lista de materiais")}${isBase ? " (lista base)" : ""}
                <small>${versions.length ? `versão atual: v${versions[0].version}` : "nova lista"}</small>
            </h3>

            ${isBase ? "<p>Vale para todas as variáveis deste item. Alterar aqui altera todas.</p>" : ""}

            ${base ? `
                <h4>Herdado da lista base (v${base.version})</h4>
                <table class="bom-table">
                    ${base.lines.map(line => {
                        const item = describeItem(line.itemId, inventory);
                        return `<tr><td>${esc(item.name)}</td><td>${number(line.quantity)} ${esc(item.unit)}</td></tr>`;
                    }).join("")}
                </table>
                <h4>Acrescentado nesta variável</h4>` : ""}

            ${sources.length ? `
                <label>Copiar materiais de outra variável
                    <select class="bom-input" data-bom-field="copy">
                        <option value="">Selecione...</option>
                        ${sources.map(bom => `
                            <option value="${esc(bom.id)}">${esc(describeItem(bom.itemId, inventory).name)}</option>
                        `).join("")}
                    </select>
                </label>` : ""}

            <table class="bom-table">
                <tr><th>Material</th><th>Quantidade</th><th></th></tr>
                ${draft.lines.map((line, index) => {
                    const item = line.itemId ? describeItem(line.itemId, inventory) : null;

                    return `
                        <tr>
                            <td>
                                <select class="bom-input" data-bom-field="item" data-index="${index}"
                                    aria-label="Material da linha ${index + 1}">
                                    <option value="">Selecione o material</option>
                                    ${item?.missing ? `<option value="${esc(line.itemId)}" selected>${esc(item.name)}</option>` : ""}
                                    ${optionGroup("Itens primários", options.primaryItems, line.itemId)}
                                    ${optionGroup("Itens", options.items, line.itemId)}
                                </select>
                            </td>
                            <td>
                                <input type="number" class="bom-input bom-quantity" min="0"
                                    aria-label="Quantidade da linha ${index + 1}"
                                    step="${item?.integer ? 1 : "any"}"
                                    data-bom-field="quantity" data-index="${index}"
                                    value="${line.quantity > 0 ? line.quantity : ""}">
                                ${esc(item?.unit || "")}
                            </td>
                            <td class="bom-actions">
                                <button type="button" class="item-secondary-button"
                                    data-bom="remove" data-index="${index}">Remover</button>
                            </td>
                        </tr>`;
                }).join("")}
            </table>

            <button type="button" class="item-secondary-button" data-bom="add">+ Material</button>

            <label>Observações
                <textarea class="bom-input" rows="2" data-bom-field="notes">${esc(draft.notes)}</textarea>
            </label>

            <button type="button" class="item-primary-button" data-bom="save">
                ${versions.length ? "Salvar como nova versão" : "Salvar lista"}
            </button>
        </section>

        <div id="bom-totals">${renderTotals()}</div>

        ${versions.length ? `
            <section class="bom-card">
                <h3>Versões</h3>
                <table class="bom-table">
                    ${versions.map(bom => `
                        <tr>
                            <td>v${bom.version}${bom.active ? " (ativa)" : ""}</td>
                            <td>${new Date(bom.createdAt).toLocaleString("pt-BR")}</td>
                            <td>${bom.lines.map(line =>
                                esc(`${number(line.quantity)}× ${describeItem(line.itemId, inventory).name}`)
                            ).join("<br>")}</td>
                        </tr>`).join("")}
                </table>
            </section>` : ""}`;
}

function renderTotals() {
    const inventory = getInventory();
    const totals = [...explodeLines([
        ...(getBaseBom(draft.itemId)?.lines || []),
        ...draft.lines.filter(line => line.itemId && line.quantity > 0)
    ])];

    if (!totals.length) return "";

    return `
        <section class="bom-card">
            <h3>Total por unidade <small>submontagens abertas</small></h3>
            <table class="bom-table">
                ${totals.map(([id, quantity]) => {
                    const item = describeItem(id, inventory);
                    return `<tr><td>${esc(item.name)}</td><td>${number(quantity)} ${esc(item.unit)}</td></tr>`;
                }).join("")}
            </table>
        </section>`;
}

// Abre o rascunho a partir da lista salva do item, se existir.
function openDraft(id, picking = false, lines = []) {
    const bom = getActiveBom(id);

    view = "editor";
    draft = {
        itemId: id,
        picking,
        lines: bom ? bom.lines.map(line => ({ ...line }))
            : lines.length ? lines
            : getBaseBom(id) ? [] : [{ itemId: "", quantity: 1 }],
        notes: bom?.notes || ""
    };
}

export function syncBomHeaderAction(header, content) {
    header?.querySelector(':scope > [data-bom="new"]')?.remove();

    const button = content.querySelector(':scope > [data-bom="new"]');
    if (button) header?.append(button);
}

function refresh() {
    const content = document.getElementById("page-content");
    if (!content) return;

    content.innerHTML = view === "list" ? renderList() : renderEditor();
    syncBomHeaderAction(document.getElementById("page-title")?.parentElement, content);
}

export function renderBom() {
    view = "list";
    draft = null;
    search = "";

    return renderList();
}

document.addEventListener("click", event => {
    const button = event.target.closest("[data-bom]");

    if (!button) return;

    const { bom: action, id, index } = button.dataset;

    if (action === "open") {
        openDraft(id);
    } else if (action === "new") {
        openDraft("", true);
    } else if (action === "back") {
        view = "list";
        draft = null;
    } else if (action === "add") {
        draft.lines.push({ itemId: "", quantity: 1 });
    } else if (action === "remove") {
        draft.lines.splice(Number(index), 1);
    } else if (action === "save") {
        const error = saveNewVersion(draft.itemId, draft.lines, draft.notes.trim());

        if (error) {
            alert(error);
            return;
        }
    }

    refresh();

    if (action === "new") {
        document.querySelector('#page-content [data-bom-field="product"]')?.focus();
    } else if (action === "back") {
        document.querySelector('.content-header > [data-bom="new"]')?.focus();
    }
});

// Digitação: atualiza o rascunho sem redesenhar, para não perder o foco.
document.addEventListener("input", event => {
    const field = event.target.dataset.bomField;

    if (field === "search") {
        search = event.target.value;
        document.getElementById("bom-rows").innerHTML = renderRows();
    } else if (field === "notes") {
        draft.notes = event.target.value;
    } else if (field === "quantity") {
        draft.lines[event.target.dataset.index].quantity = Number(event.target.value);
        // Só os totais: redesenhar a tela toda faria o próximo clique se perder.
        document.getElementById("bom-totals").innerHTML = renderTotals();
    }
});

document.addEventListener("change", event => {
    const { bomField, index } = event.target.dataset;

    if (bomField === "item") {
        draft.lines[index].itemId = event.target.value;
    } else if (bomField === "product") {
        const typed = draft.lines.filter(line => line.itemId && line.itemId !== event.target.value);
        const hadBom = getActiveBom(draft.itemId);

        // Mantém o que já foi digitado, a não ser que viesse de outra lista salva.
        openDraft(event.target.value, true, hadBom ? [] : typed);
    } else if (bomField === "copy") {
        const source = getBoms().find(bom => bom.id === event.target.value);

        if (!source) return;

        const hasData = draft.lines.some(line => line.itemId);

        if (!hasData || confirm("Substituir os materiais atuais?")) {
            draft.lines = source.lines
                .filter(line => line.itemId !== draft.itemId)
                .map(line => ({ ...line }));
        }
    } else {
        return;
    }

    refresh();
});
