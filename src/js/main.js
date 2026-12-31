
import { initializeNavigation } from "./navigation.js";

import { renderStatistics } from "./modules/statistics.js";
import {
    renderInventory,
    renderWarehouses
} from "./modules/inventory/inventory.js";
import {
    renderInventoryItems
} from "./modules/inventory/inventoryItem.js";

import { renderManufacturing } from "./modules/manufacturing.js";
import { renderBom, syncBomHeaderAction } from "./modules/manufacturing/bom.js";
import { renderOwnership } from "./modules/ownership.js";
import { renderInspection } from "./modules/inspection.js";


/* 1. PÁGINAS PRINCIPAIS */

const pages = {
    statistics: {
        title: "Estatísticas",
        render: renderStatistics
    },

    inventory: {
        title: "Estoque",
        render: renderInventory
    },

    manufacturing: {
        title: "Fabricação",
        render: renderManufacturing
    },

    ownership: {
        title: "Controle de Posse",
        render: renderOwnership
    },

    inspection: {
        title: "Triagem",
        render: renderInspection
    }
};


/* 2. SUBPÁGINAS DO ESTOQUE */

const inventoryPages = {
    warehouses: {
        title: "Armazéns",
        render: renderWarehouses
    },

    items: {
        title: "Itens",
        render: renderInventoryItems
    },

    movements: {
        title: "Movimentação",
        render: () => `
            <div class="module-placeholder">
                <h2>Movimentação</h2>
                <p>Registro de entradas, saídas e transferências.</p>
            </div>
        `
    },

    "search-item": {
        title: "Buscar por item",
        render: () => `
            <div class="module-placeholder">
                <h2>Buscar por item</h2>
                <p>Pesquisa rápida de itens do estoque.</p>
            </div>
        `
    }
};


/* SUBPÁGINAS DA FABRICAÇÃO */

const manufacturingPages = {
    bom: {
        title: "Lista de materiais",
        render: renderBom
    },

    "production-orders": {
        title: "Ordem de produção",
        render: () => `
            <div class="module-placeholder">
                <h2>Ordem de produção</h2>
                <p>Em desenvolvimento.</p>
            </div>
        `
    },

    "stock-entries": {
        title: "Lançamento no estoque",
        render: () => `
            <div class="module-placeholder">
                <h2>Lançamento no estoque</h2>
                <p>Em desenvolvimento.</p>
            </div>
        `
    }
};


/* 3. RENDERIZAÇÃO DAS PÁGINAS */

function renderPage(pageName, menuName = null) {
    let page;

    if (menuName === "inventory" && inventoryPages[pageName]) {
        page = inventoryPages[pageName];
    } else if (menuName === "manufacturing" && manufacturingPages[pageName]) {
        page = manufacturingPages[pageName];
    } else {
        page = pages[pageName];
    }

    if (!page) {
        console.error("Módulo não encontrado:", pageName);
        return;
    }

    const pageTitle = document.getElementById("page-title");
    const pageContent = document.getElementById("page-content");

    if (!pageTitle || !pageContent) {
        console.error("Elementos principais da página não encontrados.");
        return;
    }

    pageTitle.textContent = page.title;
    pageContent.innerHTML = page.render();

    const header = pageTitle.parentElement;

    header.querySelector(".warehouse-header-actions")?.remove();
    header.classList.remove("warehouse-top-header");
    syncBomHeaderAction(header, pageContent);

    if (menuName === "inventory" && pageName === "warehouses") {
        header.classList.add("warehouse-top-header");

        const actions = document.createElement("div");
        actions.className = "warehouse-header-actions";

        actions.innerHTML = `
            <p>Organize as empresas e seus locais de armazenamento.</p>

            <button
                class="warehouse-primary-button"
                data-action="open-create"
            >
                + Criar armazém
            </button>
        `;

        header.appendChild(actions);
    }
}


/* 4. INICIALIZAÇÃO DA APLICAÇÃO */

function initializeApplication() {

    // Registra o evento antes de inicializar a navegação.
    document.addEventListener("pagechange", event => {
        const { page, menu } = event.detail || {};

        if (!page) {
            console.error("Evento pagechange sem identificação da página.");
            return;
        }

        renderPage(page, menu);
    });

    initializeNavigation();

    // Página inicial.
    renderPage("statistics");
}


initializeApplication();
