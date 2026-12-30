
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
import { renderOwnership } from "./modules/ownership.js";
import { renderInspection } from "./modules/inspection.js";

import {
    renderTransfer,
    initializeTransferEvents
} from "./modules/inventory/control/transfer.js";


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
        render: renderTransfer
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


/* 3. RENDERIZAÇÃO DAS PÁGINAS */

function renderPage(pageName, menuName = null) {
    let page;

    if (menuName === "inventory" && inventoryPages[pageName]) {
        page = inventoryPages[pageName];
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

    // Atualiza o título e o conteúdo da página.
    pageTitle.textContent = page.title;
    pageContent.innerHTML = page.render();

    // Remove ações específicas da página anterior.
    const header = pageTitle.parentElement;

    header.querySelector(".warehouse-header-actions")?.remove();
    header.classList.remove("warehouse-top-header");

    // Configurações específicas da página de armazéns.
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

    // Inicializa os eventos da página de movimentação.
    if (menuName === "inventory" && pageName === "movements") {
        initializeTransferEvents(pageContent);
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


/* 5. EXECUÇÃO */

initializeApplication();
