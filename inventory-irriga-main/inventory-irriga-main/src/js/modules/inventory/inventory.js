
/* =========================================================
   INVENTORY IRRIGA
   Módulo de Estoque e Armazéns

   Estrutura:
   Empresa
      └── Armazém principal
            └── Subdivisões
                  └── Subdivisões adicionais

   Funcionalidades:
   - Cadastro de empresas
   - Cadastro de armazéns
   - Hierarquia de subdivisões
   - Edição de informações
   - Ativação e desativação
   - Exclusão lógica
   - Histórico de atividades
   ========================================================= */


/* =========================================================
   1. CONFIGURAÇÕES E ESTADO
   ========================================================= */

const STORAGE_KEY = "irriga_warehouses_v1";

let currentWarehouseId = null;
let isEditingWarehouse = false;


/* =========================================================
   2. ESTRUTURA DOS DADOS
   ========================================================= */

function emptyData() {
    return {
        companies: [],
        warehouses: []
    };
}


// Recupera os dados salvos no navegador.
function getData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const data = raw ? JSON.parse(raw) : emptyData();

        data.companies ||= [];
        data.warehouses ||= [];

        // Garante que os registros antigos tenham os novos campos.
        data.warehouses.forEach(warehouse => {
            warehouse.history ||= [];
            warehouse.active ??= true;

            warehouse.createdAt ||= new Date().toISOString();
            warehouse.updatedAt ||= warehouse.createdAt;

            warehouse.code ||= createWarehouseCode(
                data,
                warehouse.id
            );

            warehouse.location ||= "";
            warehouse.description ||= "";
            warehouse.responsible ||= "";
        });

        return data;

    } catch (error) {
        console.error("Erro ao recuperar os dados:", error);
        return emptyData();
    }
}


// Salva os dados no navegador.
function saveData(data) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(data)
    );
}

// =========================================================
// INTEGRAÇÃO COM MOVIMENTAÇÕES
// =========================================================

export function getWarehouseData() {
    return getData();
}

export function getActiveWarehouses() {
    const data = getData();

    return data.warehouses.filter(warehouse =>
        warehouse.active !== false &&
        !warehouse.deletedAt
    );
}

export function getWarehouseById(warehouseId) {
    const data = getData();

    return data.warehouses.find(warehouse =>
        warehouse.id === warehouseId &&
        warehouse.active !== false &&
        !warehouse.deletedAt
    ) || null;
}


// Protege textos inseridos pelo usuário.
function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// Formata data e horário.
function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(new Date(value));
}


// Gera códigos sequenciais para os armazéns.
function createWarehouseCode(data, ignoredId = null) {
    const numbers = data.warehouses
        .filter(item => item.id !== ignoredId)
        .map(item =>
            Number(String(item.code || "").replace(/\D/g, ""))
        )
        .filter(Number.isFinite);

    const next = Math.max(0, ...numbers) + 1;

    return `ARM-${String(next).padStart(4, "0")}`;
}


/* =========================================================
   3. HISTÓRICO
   ========================================================= */

// Adiciona um evento ao histórico.
// Os eventos anteriores nunca são apagados por esta função.
function addHistory(
    warehouse,
    type,
    title,
    description,
    details = {}
) {
    warehouse.history ||= [];

    warehouse.history.unshift({
        id: crypto.randomUUID(),
        type,
        title,
        description,
        details,
        createdAt: new Date().toISOString()
    });
}


/* =========================================================
   4. ÍCONES
   ========================================================= */

const WAREHOUSE_ICON_URL =
    "https://cdn-icons-png.flaticon.com/512/482/482185.png";

const SUBWAREHOUSE_ICON_URL =
    "https://tse4.mm.bing.net/th/id/OIP.pqbP1A_gHwbfUBkrltEQzAHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3";


function warehouseIcon(isMain) {
    const src = isMain
        ? WAREHOUSE_ICON_URL
        : SUBWAREHOUSE_ICON_URL;

    return `
        <img
            src="${src}"
            class="warehouse-image-icon"
            alt="${isMain ? "Armazém principal" : "Subdivisão"}"
        >
    `;
}


function leafIcon() {
    return `
        <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            class="company-leaf-icon"
        >
            <path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 10-8 8-16Z"/>
            <path d="M4 21c3-6 7-9 13-12"/>
        </svg>
    `;
}


/* =========================================================
   5. TELA DE ITENS DO ESTOQUE
   ========================================================= */

export function renderInventory() {
    return `
        <section class="inventory-page">
            <h2>Itens do estoque</h2>
            <p>Gerenciamento dos itens armazenados.</p>
        </section>
    `;
}


/* =========================================================
   6. ÁRVORE DE ARMAZÉNS
   ========================================================= */

// Monta a árvore hierárquica.
// A recursividade permite criar subdivisões em vários níveis.
function renderTree(
    data,
    companyId,
    parentId = null,
    level = 0
) {
    const children = data.warehouses.filter(item =>
        item.companyId === companyId &&
        item.parentId === parentId &&
        !item.deletedAt
    );

    if (!children.length) return "";

    return children.map(item => {

        const isMain = item.parentId === null;

        const hasChildren = data.warehouses.some(child =>
            child.parentId === item.id &&
            !child.deletedAt
        );

        return `
            <div class="warehouse-tree-item">

                <div
                    class="warehouse-tree-row"
                    style="--tree-level:${level}"
                >

                    <button
                        class="tree-toggle"
                        data-action="toggle"
                        data-id="${escapeHTML(item.id)}"
                        aria-label="Expandir ou recolher"
                        ${hasChildren ? "" : "disabled"}
                    >
                        ${hasChildren ? "⌄" : ""}
                    </button>


                    <span class="tree-icon">
                        ${warehouseIcon(isMain)}
                    </span>


                    <button
                        class="tree-name-button"
                        data-action="open-details"
                        data-id="${escapeHTML(item.id)}"
                    >
                        <span class="tree-name">
                            ${escapeHTML(item.name)}
                        </span>
                    </button>


                    <span class="tree-type">
                        ${isMain ? "Principal" : "Subdivisão"}
                    </span>


                    <span
                        class="warehouse-status-dot ${item.active ? "is-active" : "is-inactive"}"
                        title="${item.active ? "Ativo" : "Inativo"}"
                    ></span>


                    <!-- AÇÕES AGRUPADAS À DIREITA -->

                    <div class="warehouse-tree-actions">

                        <button
                            class="tree-add"
                            data-action="add-child"
                            data-id="${escapeHTML(item.id)}"
                            title="Criar subdivisão"
                            aria-label="Criar subdivisão"
                        >
                            +
                        </button>


                       <button
                         class="tree-delete"
                         data-action="delete-warehouse"
                         data-id="${escapeHTML(item.id)}"
                         title="Excluir armazém"
                         aria-label="Excluir armazém"
                        >
                        <img
                        src="https://thumbs.dreamstime.com/b/%C3%ADcone-vermelho-da-lixeira-no-fundo-branco-ilustra%C3%A7%C3%A3o-vetorial-de-estilo-plano-171177886.jpg"
                        alt=""
                        >
                        </button>


                        <button
                            class="tree-open"
                            data-action="open-details"
                            data-id="${escapeHTML(item.id)}"
                            title="Abrir informações"
                            aria-label="Abrir informações"
                        >
                            ›
                        </button>

                    </div>

                </div>


                <div
                    class="warehouse-children"
                    data-children="${escapeHTML(item.id)}"
                >
                    ${renderTree(
            data,
            companyId,
            item.id,
            level + 1
        )}
                </div>

            </div>
        `;

    }).join("");
}


/* =========================================================
   7. PÁGINA PRINCIPAL DE ARMAZÉNS
   ========================================================= */

export function renderWarehouses() {
    const data = getData();

    const selected = currentWarehouseId
        ? data.warehouses.find(item =>
            item.id === currentWarehouseId &&
            !item.deletedAt
        )
        : null;

    if (selected) {
        return renderWarehouseDetails(data, selected);
    }

    currentWarehouseId = null;

    return `
        <section class="warehouses-page">

            <div class="warehouse-company-list">

                ${data.companies.length
            ? data.companies.map(company => {

                const companyWarehouses =
                    data.warehouses.filter(item =>
                        item.companyId === company.id &&
                        item.parentId === null &&
                        !item.deletedAt
                    );

                return `
                                <section class="company-card">

                                    <div class="company-heading">

                                        <span class="company-icon">
                                            ${leafIcon()}
                                        </span>

                                        <h3>
                                            ${escapeHTML(company.name)}
                                        </h3>

                                    </div>


                                    <div class="warehouse-tree">

                                        ${renderTree(data, company.id)}


                                        ${companyWarehouses.length === 0
                        ? `
                                                    <p class="warehouse-empty">
                                                        Nenhum armazém cadastrado nesta empresa.
                                                    </p>
                                                `
                        : ""
                    }

                                    </div>

                                </section>
                            `;
            }).join("")

            : `
                            <div class="warehouse-empty-state">

                                <span class="company-icon">
                                    ${leafIcon()}
                                </span>

                                <h3>Nenhuma empresa cadastrada</h3>

                                <p>
                                    Comece criando uma empresa e seu primeiro armazém.
                                </p>

                            </div>
                        `
        }

            </div>

        </section>

        ${renderCreateModal(data)}
    `;
}


/* =========================================================
   8. DETALHES DO ARMAZÉM
   ========================================================= */

function renderWarehouseDetails(data, warehouse) {

    const company = data.companies.find(item =>
        item.id === warehouse.companyId
    );

    const parent = data.warehouses.find(item =>
        item.id === warehouse.parentId &&
        !item.deletedAt
    );

    const children = data.warehouses.filter(item =>
        item.parentId === warehouse.id &&
        !item.deletedAt
    );

    return `
        <section class="warehouse-details-page">

            <nav class="warehouse-breadcrumb">

                <button data-action="back-to-list">
                    Estoque / Armazéns
                </button>

                <span>/</span>

                <strong>
                    ${escapeHTML(warehouse.name)}
                </strong>

            </nav>


            <header class="warehouse-details-header">

                <div class="warehouse-details-heading">

                    <span class="warehouse-details-icon">
                        ${warehouseIcon(warehouse.parentId === null)}
                    </span>

                    <div>

                        <div class="warehouse-title-line">

                            <h2>
                                ${escapeHTML(warehouse.name)}
                            </h2>

                            <span class="warehouse-status-pill ${warehouse.active ? "is-active" : "is-inactive"}">
                                ${warehouse.active ? "Ativo" : "Inativo"}
                            </span>

                        </div>

                        <p>
                            ${escapeHTML(warehouse.code)}
                            ·
                            ${warehouse.parentId === null
            ? "Armazém principal"
            : "Subdivisão"}
                        </p>

                    </div>

                </div>


                <div class="warehouse-header-actions">

                    <button
                        class="warehouse-secondary-button"
                        data-action="back-to-list"
                    >
                        ← Voltar
                    </button>


                    ${isEditingWarehouse
            ? `
                                <button
                                    class="warehouse-secondary-button"
                                    data-action="cancel-edit"
                                >
                                    Cancelar
                                </button>

                                <button
                                    class="warehouse-primary-button"
                                    type="submit"
                                    form="warehouse-details-form"
                                >
                                    Salvar alterações
                                </button>
                            `
            : `
                                <button
                                    class="warehouse-primary-button"
                                    data-action="start-edit"
                                >
                                    Editar informações
                                </button>

                                <button
                                    class="${warehouse.active
                ? "warehouse-danger-button"
                : "warehouse-primary-button"}"
                                    data-action="toggle-warehouse-status"
                                    data-id="${escapeHTML(warehouse.id)}"
                                >
                                    ${warehouse.active
                ? "Desativar armazém"
                : "Ativar armazém"}
                                </button>
                            `
        }

                </div>

            </header>


            ${isEditingWarehouse
            ? renderWarehouseEditForm(data, warehouse)
            : renderWarehouseInformation(
                warehouse,
                company,
                parent
            )
        }


            <!-- SUBDIVISÕES -->

            <section class="warehouse-subdivisions-section">

                <div class="warehouse-section-heading">

                    <div>
                        <h3>Subdivisões</h3>

                        <p>
                            Armazéns localizados diretamente abaixo deste nível.
                        </p>
                    </div>


                    <button
                        class="warehouse-secondary-button"
                        data-action="add-child"
                        data-id="${escapeHTML(warehouse.id)}"
                    >
                        + Nova subdivisão
                    </button>

                </div>


                ${children.length
            ? `
                            <div class="warehouse-child-cards">

                                ${children.map(child => `
                                    <button
                                        class="warehouse-child-card"
                                        data-action="open-details"
                                        data-id="${escapeHTML(child.id)}"
                                    >

                                        <span>
                                            ${warehouseIcon(false)}
                                        </span>

                                        <span>

                                            <strong>
                                                ${escapeHTML(child.name)}
                                            </strong>

                                            <small>
                                                ${escapeHTML(child.code)}
                                                ·
                                                ${child.active ? "Ativo" : "Inativo"}
                                            </small>

                                        </span>

                                        <b>›</b>

                                    </button>
                                `).join("")}

                            </div>
                        `
            : `
                            <p class="warehouse-no-children">
                                Este armazém ainda não possui subdivisões.
                            </p>
                        `
        }

            </section>


            <!-- HISTÓRICO -->

            <section class="warehouse-history-section">

                <div class="warehouse-section-heading">

                    <div>
                        <h3>Histórico do armazém</h3>

                        <p>
                            Registro de criações, alterações e movimentações.
                        </p>
                    </div>

                    <span class="warehouse-history-count">
                        ${warehouse.history?.length || 0} registros
                    </span>

                </div>

                ${renderHistory(warehouse.history || [])}

            </section>

        </section>

        ${renderCreateModal(data)}
    `;
}


/* =========================================================
   9. INFORMAÇÕES GERAIS
   ========================================================= */

function renderWarehouseInformation(
    warehouse,
    company,
    parent
) {
    const fields = [
        ["Empresa", company?.name || "—"],

        [
            "Armazém superior",
            parent?.name ||
            (warehouse.parentId === null
                ? "Nível principal"
                : "—")
        ],

        ["Localização física", warehouse.location || "Não informada"],

        ["Responsável", warehouse.responsible || "Não definido"],

        ["Descrição", warehouse.description || "Sem descrição"]
    ];

    return `
        <section class="warehouse-info-card">

            <div class="warehouse-section-heading">

                <div>
                    <h3>Informações gerais</h3>

                    <p>
                        Dados de identificação e localização.
                    </p>
                </div>

            </div>


            <div class="warehouse-info-grid">

                ${fields.map(([label, value]) => `
                    <div class="warehouse-info-field">

                        <small>${label}</small>

                        <strong>
                            ${escapeHTML(value)}
                        </strong>

                    </div>
                `).join("")}


                <div class="warehouse-info-field">

                    <small>Data de criação</small>

                    <strong>
                        ${formatDate(warehouse.createdAt)}
                    </strong>

                </div>


                <div class="warehouse-info-field">

                    <small>Última atualização</small>

                    <strong>
                        ${formatDate(warehouse.updatedAt)}
                    </strong>

                </div>

            </div>

        </section>
    `;
}


/* =========================================================
   10. FORMULÁRIO DE EDIÇÃO
   ========================================================= */

function renderWarehouseEditForm(data, warehouse) {

    const company = data.companies.find(item =>
        item.id === warehouse.companyId
    );

    return `
        <form
            id="warehouse-details-form"
            class="warehouse-info-card warehouse-edit-form"
        >

            <div class="warehouse-section-heading">

                <div>
                    <h3>Editar informações</h3>

                    <p>
                        Atualize os dados deste armazém.
                    </p>
                </div>

            </div>


            <div class="warehouse-info-grid">

                <label class="warehouse-info-field">

                    <small>Código</small>

                    <input
                        value="${escapeHTML(warehouse.code)}"
                        disabled
                    >

                </label>


                <label class="warehouse-info-field">

                    <small>Nome do armazém *</small>

                    <input
                        name="name"
                        value="${escapeHTML(warehouse.name)}"
                        maxlength="80"
                        required
                    >

                </label>


                <label class="warehouse-info-field">

                    <small>Empresa</small>

                    <input
                        value="${escapeHTML(company?.name || "—")}"
                        disabled
                    >

                </label>


                <label class="warehouse-info-field">

                    <small>Localização física</small>

                    <input
                        name="location"
                        value="${escapeHTML(warehouse.location || "")}"
                        maxlength="120"
                        placeholder="Ex.: Galpão principal"
                    >

                </label>


                <label class="warehouse-info-field">

                    <small>Responsável</small>

                    <input
                        name="responsible"
                        value="${escapeHTML(warehouse.responsible || "")}"
                        maxlength="100"
                        placeholder="Nome do responsável"
                    >

                </label>


                <label class="warehouse-info-field">

                    <small>Situação</small>

                    <select name="active">

                        <option
                            value="true"
                            ${warehouse.active ? "selected" : ""}
                        >
                            Ativo
                        </option>

                        <option
                            value="false"
                            ${!warehouse.active ? "selected" : ""}
                        >
                            Inativo
                        </option>

                    </select>

                </label>


                <label class="warehouse-info-field warehouse-description-field">

                    <small>Descrição / observações</small>

                    <textarea
                        name="description"
                        rows="3"
                        maxlength="500"
                        placeholder="Informações adicionais"
                    >${escapeHTML(warehouse.description || "")}</textarea>

                </label>

            </div>

        </form>
    `;
}


/* =========================================================
   11. HISTÓRICO VISUAL
   ========================================================= */

function renderHistory(history) {

    if (!history.length) {
        return `
            <div class="warehouse-history-empty">

                <span>◷</span>

                <strong>
                    Nenhuma atividade registrada
                </strong>

                <p>
                    As criações, alterações e movimentações aparecerão aqui.
                </p>

            </div>
        `;
    }

    const iconByType = {
    created: "＋",
    updated: "✎",
    activated: "●",
    deactivated: "○",
    deleted: "×",
    entry: "↓",
    exit: "↑",
    transfer_in: "⇢",
    transfer_out: "⇢",
    possession: "◉",
    note: "☰"
};

    return `
        <div class="warehouse-timeline">

            ${history.map(event => `
                <article class="warehouse-timeline-item">

                    <span class="warehouse-timeline-icon type-${escapeHTML(event.type)}">
                        ${iconByType[event.type] || "•"}
                    </span>


                    <div class="warehouse-timeline-content">

                        <div class="warehouse-timeline-top">

                            <strong>
                                ${escapeHTML(event.title)}
                            </strong>

                            <time>
                                ${formatDate(event.createdAt)}
                            </time>

                        </div>


                        <p>
                            ${escapeHTML(event.description || "")}
                        </p>


                        ${event.details?.item
            ? `<small>Item: ${escapeHTML(event.details.item)}</small>`
            : ""
        }


                        ${event.details?.quantity != null
            ? `<small>Quantidade: ${escapeHTML(String(event.details.quantity))}</small>`
            : ""
        }


                        ${event.details?.relatedWarehouse
            ? `<small>Armazém relacionado: ${escapeHTML(event.details.relatedWarehouse)}</small>`
            : ""
        }

                    </div>

                </article>
            `).join("")}

        </div>
    `;
}


/* =========================================================
   12. MODAL DE CRIAÇÃO
   ========================================================= */

function renderCreateModal(data) {

    return `
        <div
            class="warehouse-modal-backdrop"
            id="warehouse-modal"
            aria-hidden="true"
        >

            <div
                class="warehouse-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="warehouse-modal-title"
            >

                <div class="warehouse-modal-header">

                    <div>
                        <h2 id="warehouse-modal-title">
                            Criar armazém
                        </h2>

                        <p>
                            Defina a empresa e a posição na hierarquia.
                        </p>
                    </div>


                    <button
                        class="warehouse-close"
                        type="button"
                        data-action="close-modal"
                        aria-label="Fechar"
                    >
                        ×
                    </button>

                </div>


                <form id="warehouse-form">

                    <label for="warehouse-company">
                        Empresa
                    </label>


                    <select id="warehouse-company" required>

                        <option value="">
                            Selecione uma empresa
                        </option>

                        ${data.companies.map(company => `
                            <option value="${escapeHTML(company.id)}">
                                ${escapeHTML(company.name)}
                            </option>
                        `).join("")}

                        <option value="__new__">
                            + Criar nova empresa
                        </option>

                    </select>


                    <div
                        id="new-company-field"
                        class="warehouse-form-field"
                        hidden
                    >

                        <label for="new-company-name">
                            Nome da nova empresa
                        </label>

                        <input
                            id="new-company-name"
                            type="text"
                            maxlength="80"
                            placeholder="Digite o nome da empresa"
                        >

                    </div>


                    <div class="warehouse-modal-divider"></div>


                    <label for="warehouse-parent">
                        Armazém superior
                    </label>


                    <select id="warehouse-parent">

                        <option value="">
                            Criar como armazém principal
                        </option>

                    </select>


                    <div class="warehouse-form-field">

                        <label for="warehouse-name">
                            Nome do armazém
                        </label>

                        <input
                            id="warehouse-name"
                            type="text"
                            maxlength="80"
                            placeholder="Ex.: Estoque de componentes"
                            required
                        >

                    </div>


                    <div class="warehouse-modal-footer">

                        <button
                            type="button"
                            class="warehouse-secondary-button"
                            data-action="close-modal"
                        >
                            Cancelar
                        </button>


                        <button
                            type="submit"
                            class="warehouse-primary-button"
                        >
                            Salvar armazém
                        </button>

                    </div>

                </form>

            </div>

        </div>
    `;
}


/* =========================================================
   13. ABRIR E FECHAR MODAL
   ========================================================= */

function openModal() {

    const modal = document.getElementById("warehouse-modal");

    if (!modal) return;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");

    const company = document.getElementById("warehouse-company");
    const newCompany = document.getElementById("new-company-name");
    const newCompanyField = document.getElementById("new-company-field");
    const parent = document.getElementById("warehouse-parent");
    const name = document.getElementById("warehouse-name");

    if (company) company.value = "";
    if (newCompany) newCompany.value = "";

    if (newCompanyField) {
        newCompanyField.hidden = true;
    }

    if (parent) {
        parent.innerHTML = `
            <option value="">
                Criar como armazém principal
            </option>
        `;
    }

    if (name) {
        name.value = "";
        name.focus();
    }
}


function closeModal() {

    const modal = document.getElementById("warehouse-modal");

    if (!modal) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
}


// Atualiza as opções de armazém superior.
function updateParentOptions(companyId) {

    const data = getData();

    const select = document.getElementById("warehouse-parent");

    if (!select) return;

    const options = data.warehouses.filter(item =>
        item.companyId === companyId &&
        item.active &&
        !item.deletedAt
    );

    select.innerHTML = `
        <option value="">
            Criar como armazém principal
        </option>

        ${options.map(item => `
            <option value="${escapeHTML(item.id)}">
                ${escapeHTML(item.name)}
            </option>
        `).join("")}
    `;
}


/* =========================================================
   14. CRIAR ARMAZÉM
   ========================================================= */

function createWarehouse() {

    const data = getData();

    const companySelect =
        document.getElementById("warehouse-company");

    const newCompanyInput =
        document.getElementById("new-company-name");

    const parentSelect =
        document.getElementById("warehouse-parent");

    const nameInput =
        document.getElementById("warehouse-name");

    let companyId = companySelect.value;


    // Criação de uma nova empresa, se necessário.
    if (companyId === "__new__") {

        const companyName = newCompanyInput.value.trim();

        if (!companyName) {
            alert("Informe o nome da empresa.");
            newCompanyInput.focus();
            return;
        }

        const company = {
            id: crypto.randomUUID(),
            name: companyName,
            createdAt: new Date().toISOString()
        };

        data.companies.push(company);

        companyId = company.id;
    }


    if (!companyId) {
        alert("Selecione ou crie uma empresa.");
        return;
    }


    const name = nameInput.value.trim();

    if (!name) {
        alert("Informe o nome do armazém.");
        nameInput.focus();
        return;
    }


    const parentId = parentSelect.value || null;


    // Confere se o armazém superior existe e está ativo.
    if (parentId) {

        const parent = data.warehouses.find(item =>
            item.id === parentId &&
            item.companyId === companyId &&
            item.active &&
            !item.deletedAt
        );

        if (!parent) {
            alert("O armazém superior selecionado não está disponível.");
            return;
        }
    }


    const now = new Date().toISOString();

    const warehouse = {
        id: crypto.randomUUID(),
        code: createWarehouseCode(data),

        companyId,
        parentId,

        name,

        location: "",
        description: "",
        responsible: "",

        active: true,

        createdAt: now,
        updatedAt: now,

        history: []
    };


    addHistory(
        warehouse,
        "created",
        "Armazém criado",
        `${name} foi cadastrado na empresa ${data.companies.find(c => c.id === companyId)?.name || ""
        }.`
    );


    data.warehouses.push(warehouse);

    saveData(data);

    closeModal();

    refreshWarehousePage();
}


/* =========================================================
   15. EDITAR ARMAZÉM
   ========================================================= */

function saveWarehouseDetails(form) {

    const data = getData();

    const warehouse = data.warehouses.find(item =>
        item.id === currentWarehouseId &&
        !item.deletedAt
    );

    if (!warehouse) return;

    const formData = new FormData(form);

    const next = {
        name: String(formData.get("name") || "").trim(),
        location: String(formData.get("location") || "").trim(),
        responsible: String(formData.get("responsible") || "").trim(),
        description: String(formData.get("description") || "").trim(),
        active: formData.get("active") === "true"
    };


    if (!next.name) {
        alert("O nome do armazém é obrigatório.");
        return;
    }


    const labels = {
        name: "Nome",
        location: "Localização física",
        responsible: "Responsável",
        description: "Descrição",
        active: "Situação"
    };

    const changes = [];

    Object.keys(next).forEach(key => {

        if (warehouse[key] !== next[key]) {

            changes.push({
                field: labels[key],
                before: warehouse[key] ?? "",
                after: next[key]
            });

        }

    });


    if (!changes.length) {
        isEditingWarehouse = false;
        refreshWarehousePage();
        return;
    }


    const wasActive = warehouse.active;

    Object.assign(warehouse, next);

    warehouse.updatedAt = new Date().toISOString();


    const summary = changes.map(change =>
        `${change.field}: "${change.before || "vazio"}" → "${change.after || "vazio"}"`
    ).join("; ");


    addHistory(
        warehouse,
        "updated",
        "Informações atualizadas",
        summary,
        { changes }
    );


    // Registra separadamente a mudança de situação.
    if (wasActive !== warehouse.active) {

        addHistory(
            warehouse,
            warehouse.active ? "activated" : "deactivated",

            warehouse.active
                ? "Armazém ativado"
                : "Armazém desativado",

            warehouse.active
                ? "O armazém voltou a ficar ativo."
                : "O armazém foi marcado como inativo."
        );

    }


    isEditingWarehouse = false;

    saveData(data);

    refreshWarehousePage();
}


/* =========================================================
   16. ATIVAR E DESATIVAR
   ========================================================= */

function toggleWarehouseStatus(warehouseId) {

    const data = getData();

    const warehouse = data.warehouses.find(item =>
        item.id === warehouseId &&
        !item.deletedAt
    );

    if (!warehouse) return;

    const activating = !warehouse.active;

    const confirmed = confirm(
        activating
            ? `Deseja ativar o armazém "${warehouse.name}"?`
            : `Deseja desativar o armazém "${warehouse.name}"?`
    );

    if (!confirmed) return;


    warehouse.active = activating;
    warehouse.updatedAt = new Date().toISOString();


    addHistory(
        warehouse,
        activating ? "activated" : "deactivated",

        activating
            ? "Armazém ativado"
            : "Armazém desativado",

        activating
            ? "O armazém foi ativado novamente."
            : "O armazém foi desativado. Seu cadastro e histórico foram preservados."
    );


    saveData(data);

    isEditingWarehouse = false;

    refreshWarehousePage();
}


/* =========================================================
   17. EXCLUIR ARMAZÉM
   ========================================================= */

// A exclusão é lógica.
// O registro continua salvo, mas desaparece da árvore.
function deleteWarehouse(warehouseId) {

    const data = getData();

    const warehouse = data.warehouses.find(item =>
        item.id === warehouseId &&
        !item.deletedAt
    );

    if (!warehouse) return;


    // Impede excluir um armazém que ainda possui subdivisões.
    const children = data.warehouses.filter(item =>
        item.parentId === warehouseId &&
        !item.deletedAt
    );

    if (children.length > 0) {

        alert(
            "Não é possível excluir este armazém enquanto houver subdivisões cadastradas. Exclua primeiro as subdivisões."
        );

        return;
    }


    const confirmed = confirm(
        `Deseja excluir o armazém "${warehouse.name}"?\n\nO registro e o histórico serão preservados, mas ele deixará de aparecer na árvore.`
    );

    if (!confirmed) return;


    const now = new Date().toISOString();

    warehouse.deletedAt = now;
    warehouse.active = false;
    warehouse.updatedAt = now;


    addHistory(
        warehouse,
        "deleted",
        "Armazém excluído",
        "O armazém foi removido da estrutura principal. Seu cadastro e histórico foram preservados."
    );


    saveData(data);

    currentWarehouseId = null;
    isEditingWarehouse = false;

    refreshWarehousePage();
}


/* =========================================================
   18. ATUALIZAR A PÁGINA
   ========================================================= */

function refreshWarehousePage() {

    const content = document.getElementById("page-content");

    if (content) {
        content.innerHTML = renderWarehouses();
    }
}


/* =========================================================
   19. REGISTRAR MOVIMENTAÇÕES
   ========================================================= */

// Função preparada para integração com o módulo de movimentações.
// Ela registra o evento no histórico, mas não altera quantidades.

export function registerWarehouseMovements(movements = []) {
    if (!Array.isArray(movements) || movements.length === 0) {
        return {
            success: false,
            message: "Nenhuma movimentação informada."
        };
    }

    const data = getData();

    const labels = {
        entry: "Entrada de estoque",
        exit: "Saída de estoque",
        transfer_in: "Transferência recebida",
        transfer_out: "Transferência enviada",
        possession: "Registro de posse"
    };

    const iconByType = {
        entry: "↓",
        exit: "↑",
        transfer_in: "⇢",
        transfer_out: "⇢",
        possession: "◉"
    };

    // Validar todos antes de modificar qualquer histórico.
    for (const movement of movements) {
        const warehouse = data.warehouses.find(item =>
            item.id === movement.warehouseId &&
            !item.deletedAt
        );

        if (!warehouse) {
            return {
                success: false,
                message: "Um dos armazéns não foi encontrado."
            };
        }

        if (!warehouse.active) {
            return {
                success: false,
                message: `O armazém "${warehouse.name}" está inativo.`
            };
        }

        if (!labels[movement.type]) {
            return {
                success: false,
                message: "Tipo de movimentação inválido."
            };
        }

        if (
            !Number.isFinite(Number(movement.quantity)) ||
            Number(movement.quantity) <= 0
        ) {
            return {
                success: false,
                message: "Quantidade inválida."
            };
        }

        if (!movement.itemId || !movement.item) {
            return {
                success: false,
                message: "Item não informado."
            };
        }

        if (
            movement.type === "possession" &&
            !movement.possessionReceiver
        ) {
            return {
                success: false,
                message: "Informe quem recebeu a posse do item."
            };
        }
    }

    const now = new Date().toISOString();

    movements.forEach(movement => {
        const warehouse = data.warehouses.find(item =>
            item.id === movement.warehouseId
        );

        const quantity = Number(movement.quantity);
        const unit = movement.unit || "UN";

        const description = movement.description ||
            (
                movement.type === "possession"
                    ? `Posse de ${movement.item} registrada para ${movement.possessionReceiver}.`
                    : `${quantity} ${unit} de ${movement.item}.`
            );

        addHistory(
            warehouse,
            movement.type,
            labels[movement.type],
            description,
            {
                item: movement.item,
                itemId: movement.itemId,
                quantity,
                unit,

                relatedWarehouse: movement.relatedWarehouse || "",
                relatedWarehouseId: movement.relatedWarehouseId || null,

                transferId: movement.transferId || null,
                movementId: movement.movementId || null,

                // Dados específicos do registro de posse.
                physicalId: movement.physicalId || null,
                possessionReceiver: movement.possessionReceiver || "",
                possessionResponsible: movement.possessionResponsible || "",
                observation: movement.observation || "",

                icon: iconByType[movement.type]
            }
        );

        warehouse.updatedAt = now;
    });

    saveData(data);

    if (
        currentWarehouseId &&
        movements.some(item => item.warehouseId === currentWarehouseId)
    ) {
        refreshWarehousePage();
    }

    return {
        success: true,
        message: "Histórico dos armazéns atualizado."
    };
}



// Compatibilidade com chamadas antigas.
export function registerWarehouseMovement(warehouseId, movement = {}) {
    return registerWarehouseMovements([
        {
            ...movement,
            warehouseId
        }
    ]).success;
}


/* =========================================================
   20. EVENTOS
   ========================================================= */

// Os eventos são registrados somente uma vez.
// Isso permite atualizar a página sem duplicar listeners.
if (!window.__warehouseEventsInitialized) {

    window.__warehouseEventsInitialized = true;


    /* -----------------------------------------
       CLIQUES
       ----------------------------------------- */

    document.addEventListener("click", event => {

        const button = event.target.closest("[data-action]");

        if (!button) return;

        const action = button.dataset.action;


        // Abre a criação de armazém.
        if (action === "open-create") {
            openModal();
        }


        // Fecha o modal.
        if (action === "close-modal") {
            closeModal();
        }


        // Retorna à árvore.
        if (action === "back-to-list") {

            currentWarehouseId = null;
            isEditingWarehouse = false;

            refreshWarehousePage();
        }


        // Abre os detalhes.
        if (action === "open-details") {

            currentWarehouseId = button.dataset.id;
            isEditingWarehouse = false;

            refreshWarehousePage();
        }


        // Inicia a edição.
        if (action === "start-edit") {

            const data = getData();

            const warehouse = data.warehouses.find(item =>
                item.id === currentWarehouseId &&
                !item.deletedAt
            );

            if (warehouse) {
                isEditingWarehouse = true;
                refreshWarehousePage();
            }
        }


        // Cancela a edição.
        if (action === "cancel-edit") {

            isEditingWarehouse = false;

            refreshWarehousePage();
        }


        // Ativa ou desativa.
        if (action === "toggle-warehouse-status") {

            toggleWarehouseStatus(button.dataset.id);
        }


        // Exclui o armazém.
        if (action === "delete-warehouse") {

            deleteWarehouse(button.dataset.id);
        }


        // Expande ou recolhe subdivisões.
        if (action === "toggle") {

            const id = button.dataset.id;

            const children = Array.from(
                document.querySelectorAll("[data-children]")
            ).find(element =>
                element.dataset.children === id
            );

            if (children) {

                children.classList.toggle("is-collapsed");

                button.textContent =
                    children.classList.contains("is-collapsed")
                        ? "›"
                        : "⌄";
            }
        }


        // Cria uma subdivisão.
        if (action === "add-child") {

            const data = getData();

            const parent = data.warehouses.find(item =>
                item.id === button.dataset.id &&
                !item.deletedAt
            );

            if (!parent) return;


            if (!parent.active) {

                alert(
                    "Não é possível criar subdivisões em um armazém inativo."
                );

                return;
            }


            openModal();

            const companySelect =
                document.getElementById("warehouse-company");

            companySelect.value = parent.companyId;

            updateParentOptions(parent.companyId);

            document.getElementById("warehouse-parent").value =
                parent.id;

            document.getElementById("warehouse-name")?.focus();
        }

    });


    /* -----------------------------------------
       ALTERAÇÕES NOS CAMPOS
       ----------------------------------------- */

    document.addEventListener("change", event => {

        if (event.target.id === "warehouse-company") {

            const value = event.target.value;

            const newCompanyField =
                document.getElementById("new-company-field");

            if (newCompanyField) {
                newCompanyField.hidden = value !== "__new__";
            }

            updateParentOptions(
                value === "__new__" ? "" : value
            );
        }

    });


    /* -----------------------------------------
       ENVIO DOS FORMULÁRIOS
       ----------------------------------------- */

    document.addEventListener("submit", event => {

        if (event.target.id === "warehouse-form") {

            event.preventDefault();

            createWarehouse();
        }


        if (event.target.id === "warehouse-details-form") {

            event.preventDefault();

            saveWarehouseDetails(event.target);
        }

    });

}
