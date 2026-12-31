import {
    renderTransferModal,
    initializeTransferModalEvents
} from "./transferModal.js";

import { listMovements, TYPE_LABELS } from "./movimentacaoData.js";

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Converte o registro salvo para as colunas da tabela.
function toRow(movement) {
    return {
        type: TYPE_LABELS[movement.type],
        productName: movement.itemName,
        origin: movement.originName,
        destination: movement.destinationName,
        date: new Date(movement.createdAt).toLocaleString("pt-BR"),
        quantity: `${movement.quantity.toLocaleString("pt-BR")} ${movement.unit}`
    };
}

export function renderTransfer(movements = listMovements().map(toRow)) {
    const rows = movements.length
        ? movements.map(movement => `
            <tr>
                <td>${escapeHTML(movement.type)}</td>

                <td>
                    <div class="transfer-product">
                        <span class="transfer-product-name">
                            ${escapeHTML(movement.productName)}
                        </span>
                        <span class="transfer-product-id">
                            ID: ${escapeHTML(movement.productId || "—")}
                        </span>
                    </div>
                </td>

                <td>
                    <div class="transfer-location">
                        <span>${escapeHTML(movement.origin || "—")}</span>
                        <span class="transfer-location-arrow">→</span>
                        <span>${escapeHTML(movement.destination || "—")}</span>
                    </div>
                </td>

                <td>${escapeHTML(movement.date)}</td>

                <td>
                    <span class="transfer-quantity">
                        ${escapeHTML(movement.quantity)}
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
                Acompanhe as entradas, saídas e transferências do inventário.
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

                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>

            ${renderTransferModal()}

        </section>
    `;
}

export function initializeTransferEvents(container) {
    if (!container) return;

    const openButton = container.querySelector(
        '[data-action="open-transfer-modal"]'
    );

    const modal = container.querySelector(
        '[data-modal="transfer"]'
    );

    if (!openButton || !modal) return;

    // Liga os eventos do pop-up uma única vez.
    initializeTransferModalEvents(modal);

    openButton.addEventListener("click", () => {
        modal.hidden = false;
    });
}
