import {
    getItemOptions,
    getWarehouseOptions,
    getBalance,
    saveMovement
} from "./movimentacaoData.js";

/* =========================================================
   CAMPOS DE CADA TIPO DE MOVIMENTAÇÃO
========================================================= */

const FIELDS_BY_TYPE = {
    entry: ["item", "quantity", "sender", "destination"],
    exit: ["item", "quantity", "origin", "recipient"],
    transfer: ["item", "quantity", "origin", "destination", "sentBy", "receivedBy"],
    ownership: ["item", "quantity", "origin", "representative", "sentBy", "receivedBy"]
};

const FIELDS = {
    item: { label: "Item", options: getItemOptions, empty: "Nenhum item cadastrado" },
    quantity: { label: "Quantidade", type: "number" },
    sender: { label: "Remetente", options: getWarehouseOptions, other: true, empty: "Selecione" },
    recipient: { label: "Destinatário", options: getWarehouseOptions, other: true, empty: "Selecione" },
    origin: { label: "Armazém de origem", options: getWarehouseOptions, empty: "Nenhum armazém ativo" },
    destination: { label: "Armazém de destino", options: getWarehouseOptions, empty: "Nenhum armazém ativo" },
    representative: { label: "Representante", type: "text" },
    sentBy: { label: "Responsável pelo envio", type: "text" },
    receivedBy: { label: "Responsável pelo recebimento", type: "text" }
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
}

function renderField(name) {
    const field = FIELDS[name];
    const id = `transfer-${name}`;
    let input;

    if (field.options) {
        const options = field.options();

        input = `
            <select id="${id}" name="${name}">
                <option value="">${options.length || field.other ? "Selecione" : field.empty}</option>
                ${options.map(option => `
                    <option value="${escapeHTML(option.id)}">${escapeHTML(option.name)}</option>
                `).join("")}
                ${field.other ? '<option value="__other__">Outro (digitar o nome)</option>' : ""}
            </select>
            ${field.other ? `
                <input name="${name}Other" type="text" maxlength="100"
                       placeholder="Nome" aria-label="Nome do ${field.label.toLowerCase()}" hidden>
            ` : ""}
        `;
    } else {
        const extra = field.type === "number" ? 'min="0" step="any"' : 'maxlength="100"';

        input = `<input id="${id}" name="${name}" type="${field.type}" ${extra}>`;
    }

    return `<label for="${id}">${field.label}</label>${input}`;
}

export function renderTransferModal() {
    return `
        <div class="transfer-modal-backdrop"
             data-modal="transfer"
             hidden>

            <div class="transfer-modal">

                <div class="transfer-modal-header">
                    <div>
                        <h2>Nova movimentação</h2>
                        <p>Selecione o tipo de operação que deseja registrar.</p>
                    </div>

                    <button type="button"
                            class="transfer-modal-close"
                            data-action="close-transfer">
                        ×
                    </button>
                </div>

                <form class="transfer-modal-body" id="transfer-form" novalidate>

                    <label for="transfer-type">
                        Tipo de movimentação
                    </label>

                    <select id="transfer-type" name="type">
                        <option value="">Selecione o tipo</option>
                        <option value="entry">Entrada</option>
                        <option value="exit">Saída</option>
                        <option value="transfer">Transferência</option>
                        <option value="ownership">Envio para posse</option>
                    </select>

                    <div data-transfer-fields>
                        <p class="transfer-modal-placeholder">
                            Selecione um tipo de movimentação para visualizar os campos.
                        </p>
                    </div>

                    <p class="transfer-balance" data-transfer-balance></p>
                    <p class="transfer-error" data-transfer-error role="alert"></p>

                </form>

                <div class="transfer-modal-footer">
                    <button type="button"
                            class="transfer-cancel-button"
                            data-action="close-transfer">
                        Cancelar
                    </button>

                    <button type="submit"
                            form="transfer-form"
                            class="transfer-button">
                        Salvar
                    </button>
                </div>

            </div>
        </div>
    `;
}

export function initializeTransferModalEvents(modal) {
    const typeSelect = modal.querySelector("#transfer-type");
    const fieldsContainer = modal.querySelector("[data-transfer-fields]");

    function renderFields(type) {
        const fields = FIELDS_BY_TYPE[type];

        fieldsContainer.innerHTML = fields
            ? fields.map(renderField).join("")
            : `
                <p class="transfer-modal-placeholder">
                    Selecione um tipo de movimentação para visualizar os campos.
                </p>
            `;
    }

    const form = modal.querySelector("#transfer-form");
    const balanceText = modal.querySelector("[data-transfer-balance]");
    const errorText = modal.querySelector("[data-transfer-error]");

    function showBalance() {
        const itemId = form.elements.item?.value;
        const originId = form.elements.origin?.value
            || form.elements.sender?.value;

        balanceText.textContent = itemId && originId && originId !== "__other__"
            ? `Saldo disponível na origem: ${getBalance(itemId, originId)}`
            : "";
    }

    typeSelect.addEventListener("change", () => {
        renderFields(typeSelect.value);
    });

    form.addEventListener("change", () => {
        errorText.textContent = "";

        // Mostra a caixa de texto só quando escolhe "Outro".
        ["sender", "recipient"].forEach(name => {
            const other = form.elements[`${name}Other`];

            if (other) other.hidden = form.elements[name].value !== "__other__";
        });

        showBalance();
    });

    form.addEventListener("submit", event => {
        event.preventDefault();

        const error = saveMovement(Object.fromEntries(new FormData(form)));

        if (error) {
            errorText.textContent = error;
            return;
        }

        // Redesenha a página para mostrar a nova linha.
        document.dispatchEvent(new CustomEvent("pagechange", {
            detail: { menu: "inventory", page: "movements" }
        }));
    });

    modal.querySelectorAll('[data-action="close-transfer"]').forEach(button => {
        button.addEventListener("click", () => {
            modal.hidden = true;
        });
    });

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            modal.hidden = true;
        }
    });
}