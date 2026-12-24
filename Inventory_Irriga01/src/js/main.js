
import { initializeNavigation } from "./navigation.js";

import { renderStatistics } from "./modules/statistics.js";
import { renderInventory } from "./modules/inventory.js";
import { renderManufacturing } from "./modules/manufacturing.js";
import { renderOwnership } from "./modules/ownership.js";
import { renderInspection } from "./modules/inspection.js";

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

function renderPage(pageName) {

    const page = pages[pageName];

    if (!page) {
        console.error("Módulo não encontrado:", pageName);
        return;
    }

    document.getElementById("page-title").textContent =
        page.title;

    document.getElementById("page-content").innerHTML =
        page.render();

}

function initializeApplication() {

    initializeNavigation();

    window.addEventListener("pagechange", event => {
        renderPage(event.detail.page);
    });

    renderPage("statistics");

}

initializeApplication();
