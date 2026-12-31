export function renderTransferModal(data = {}) {
    const warehouses = data.warehouses || [];
    const items = data.items || [];

    const warehouseOptions = warehouses.map(warehouse => `
        <option value="${warehouse.id}">
            ${warehouse.name} · ${warehouse.code || warehouse.id}
        </option>
    `).join("");

    const itemOptions = items.map(item => `
        <option
            value="${item.id}"
            data-unit="${item.unit || "UN"}"
            data-control="${item.controlType || "quantity"}"
            data-identification-mode="${item.identificationMode || "none"}"
        >
            ${item.name}
        </option>
    `).join("");

    return `
        <div class="transfer-modal-backdrop"
             data-modal="transfer"
             hidden>

            <div class="transfer-modal"
                 role="dialog"
                 aria-modal="true"
                 aria-labelledby="transfer-modal-title">

                <div class="transfer-modal-header">
                    <div>
                        <h2 id="transfer-modal-title">Nova movimentação</h2>
                        <p>Registre uma operação no inventário.</p>
                    </div>

                    <button type="button"
                            class="transfer-modal-close"
                            data-action="close-transfer">
                        ×
                    </button>
                </div>

                <form id="transfer-form">

                    <div class="transfer-modal-body">

                        <div class="transfer-field">
                            <label for="transfer-type">
                                Tipo de movimentação
                            </label>

                            <select id="transfer-type" name="type" required>
                                <option value="">Selecione</option>
                                <option value="entry">Entrada</option>
                                <option value="exit">Saída</option>
                                <option value="transfer">Transferência</option>
                                <option value="possession">Registrar posse</option>
                            </select>
                        </div>

                        <div class="transfer-field">
                            <label for="transfer-item">Item</label>

                            <select id="transfer-item" name="itemId" required>
                                <option value="">Selecione um item</option>
                                ${itemOptions}
                            </select>
                        </div>

                        <div class="transfer-item-info"
                             data-item-info>
                            Selecione um item para visualizar suas informações.
                        </div>

                        <div class="transfer-field"
                             data-field="physical-id"
                             hidden>

                            <label for="transfer-physical-id"
                                   data-physical-id-label>
                                ID físico
                            </label>

                            <input
                                id="transfer-physical-id"
                                name="physicalId"
                                type="text"
                                maxlength="100"
                                autocomplete="off"
                                placeholder="Informe o ID físico"
                            >

                            <small data-physical-id-hint>
                                Informe o identificador físico.
                            </small>
                        </div>

                        <div class="transfer-field"
                             data-field="quantity">

                            <label for="transfer-quantity">Quantidade</label>

                            <input
                                id="transfer-quantity"
                                name="quantity"
                                type="number"
                                min="0.001"
                                step="any"
                                placeholder="Informe a quantidade"
                                required
                            >
                        </div>

                        <div class="transfer-field"
                             data-field="origin"
                             hidden>

                            <label for="transfer-origin">
                                Armazém de origem
                            </label>

                            <select id="transfer-origin" name="origin">
                                <option value="">Selecione a origem</option>
                                ${warehouseOptions}
                            </select>

                            <small data-origin-balance></small>
                        </div>

                        <div class="transfer-field"
                             data-field="destination"
                             hidden>

                            <label for="transfer-destination">
                                Armazém de destino
                            </label>

                            <select id="transfer-destination"
                                    name="destination">
                                <option value="">Selecione o destino</option>
                                ${warehouseOptions}
                            </select>
                        </div>

                        <div class="transfer-field"
                             data-field="sender"
                             hidden>

                            <label for="transfer-sender">
                                Responsável pelo envio
                            </label>

                            <input
                                id="transfer-sender"
                                name="sender"
                                type="text"
                                maxlength="100"
                                placeholder="Nome do responsável"
                            >
                        </div>

                        <div class="transfer-field"
                             data-field="receiver"
                             hidden>

                            <label for="transfer-receiver">
                                Responsável pelo recebimento
                            </label>

                            <input
                                id="transfer-receiver"
                                name="receiver"
                                type="text"
                                maxlength="100"
                                placeholder="Nome do responsável"
                            >
                        </div>

                        <div class="transfer-field"
                             data-field="external"
                             hidden>

                            <label for="transfer-external">
                                Destinatário
                            </label>

                            <input
                                id="transfer-external"
                                name="external"
                                type="text"
                                maxlength="100"
                                placeholder="Nome do destinatário"
                            >
                        </div>

                        <div class="transfer-field"
                             data-field="possession"
                             hidden>

                            <label for="transfer-possession">
                                Pessoa que receberá a posse
                            </label>

                            <input
                                id="transfer-possession"
                                name="possessionReceiver"
                                type="text"
                                maxlength="100"
                                placeholder="Nome do representante ou colaborador"
                            >
                        </div>

                        <div class="transfer-field"
                             data-field="possession-responsible"
                             hidden>

                            <label for="transfer-possession-responsible">
                                Responsável pela entrega
                            </label>

                            <input
                                id="transfer-possession-responsible"
                                name="possessionResponsible"
                                type="text"
                                maxlength="100"
                                placeholder="Nome de quem está entregando"
                            >
                        </div>

                        <div class="transfer-field"
                             data-field="observation">

                            <label for="transfer-observation">
                                Observação
                            </label>

                            <input
                                id="transfer-observation"
                                name="observation"
                                type="text"
                                maxlength="500"
                                placeholder="Observações (opcional)"
                            >
                        </div>

                        <div class="transfer-error"
                             data-transfer-error
                             hidden></div>

                    </div>

                    <div class="transfer-modal-footer">

                        <button type="button"
                                class="transfer-cancel-button"
                                data-action="close-transfer">
                            Cancelar
                        </button>

                        <button type="submit"
                                class="transfer-save-button">
                            Registrar movimentação
                        </button>

                    </div>

                </form>

            </div>
        </div>

        <style>
            .transfer-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 1000;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                background: rgba(20, 35, 55, .45);
            }

            .transfer-modal-backdrop[hidden],
            .transfer-field[hidden],
            .transfer-error[hidden] {
                display: none;
            }

            .transfer-modal {
                width: 100%;
                max-width: 620px;
                max-height: 90vh;
                overflow-y: auto;
                background: #FFFFFF;
                border-radius: 10px;
                box-shadow: 0 12px 40px rgba(0, 0, 0, .15);
            }

            .transfer-modal-header,
            .transfer-modal-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                padding: 20px 24px;
            }

            .transfer-modal-header {
                border-bottom: 1px solid #E8EDF3;
            }

            .transfer-modal-header h2 {
                margin: 0;
                color: #263445;
                font-size: 18px;
            }

            .transfer-modal-header p {
                margin: 5px 0 0;
                color: #718096;
                font-size: 13px;
            }

            .transfer-modal-close {
                border: none;
                background: transparent;
                color: #718096;
                font-size: 25px;
                cursor: pointer;
            }

            .transfer-modal-body {
                display: flex;
                flex-direction: column;
                gap: 15px;
                padding: 24px;
            }

            .transfer-field {
                display: flex;
                flex-direction: column;
                gap: 7px;
            }

            .transfer-field label {
                color: #263445;
                font-size: 13px;
                font-weight: 600;
            }

            .transfer-field input,
            .transfer-field select {
                width: 100%;
                min-height: 40px;
                padding: 0 12px;
                border: 1px solid #DCE3EC;
                border-radius: 6px;
                background: #FFFFFF;
                color: #263445;
                font-size: 13px;
            }

            .transfer-field small {
                color: #718096;
                font-size: 12px;
            }

            .transfer-item-info {
                padding: 10px 12px;
                border-radius: 6px;
                background: #F5F7FA;
                color: #718096;
                font-size: 12px;
            }

            .transfer-error {
                padding: 10px 12px;
                border-radius: 6px;
                background: #FFF1F0;
                color: #C0392B;
                font-size: 13px;
            }

            .transfer-modal-footer {
                justify-content: flex-end;
                border-top: 1px solid #E8EDF3;
            }

            .transfer-cancel-button,
            .transfer-save-button {
                min-height: 36px;
                padding: 0 14px;
                border-radius: 6px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
            }

            .transfer-cancel-button {
                border: 1px solid #DCE3EC;
                background: #FFFFFF;
                color: #263445;
            }

            .transfer-save-button {
                border: 1px solid #1677FF;
                background: #1677FF;
                color: #FFFFFF;
            }
        </style>
    `;
}


export function initializeTransferModalEvents(modal, callbacks = {}) {
    const form = modal.querySelector("#transfer-form");
    const typeSelect = modal.querySelector("#transfer-type");
    const itemSelect = modal.querySelector("#transfer-item");
    const originSelect = modal.querySelector("#transfer-origin");
    const destinationSelect = modal.querySelector("#transfer-destination");

    const quantityInput = modal.querySelector("#transfer-quantity");
    const physicalIdInput = modal.querySelector("#transfer-physical-id");

    const itemInfo = modal.querySelector("[data-item-info]");
    const balanceInfo = modal.querySelector("[data-origin-balance]");
    const errorBox = modal.querySelector("[data-transfer-error]");

    const physicalIdLabel = modal.querySelector(
        "[data-physical-id-label]"
    );

    const physicalIdHint = modal.querySelector(
        "[data-physical-id-hint]"
    );

    const fields = selector =>
        modal.querySelector(`[data-field="${selector}"]`);

    function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
    }

    function clearError() {
        errorBox.textContent = "";
        errorBox.hidden = true;
    }

    function getSelectedItem() {
        return itemSelect.selectedOptions[0];
    }

    function getIdentificationMode() {
        const option = getSelectedItem();

        if (!option?.value) return "none";

        const mode = option.dataset.identificationMode;

        if (["individual", "lot", "none"].includes(mode)) {
            return mode;
        }

        // Compatibilidade com registros anteriores.
        return option.dataset.control === "individual"
            ? "individual"
            : "none";
    }

    function isIndividualItem() {
        return getIdentificationMode() === "individual";
    }

    function isLotItem() {
        return getIdentificationMode() === "lot";
    }
    function usesPhysicalId() {
        return isIndividualItem();
    }

    function updateItemInfo() {
        const option = getSelectedItem();

        if (!option || !option.value) {
            itemInfo.textContent =
                "Selecione um item para visualizar suas informações.";

            updateTypeFields();
            return;
        }

        const mode = getIdentificationMode();
        const unit = option.dataset.unit || "UN";

        if (mode === "individual") {
            itemInfo.textContent =
                "ID individual: cada unidade será movimentada separadamente.";

        } else if (mode === "lot") {
            itemInfo.textContent =
                `Controle quantitativo por lote. Unidade de medida: ${unit}.`;

        } else {
            itemInfo.textContent =
                `Controle quantitativo sem ID físico. Unidade de medida: ${unit}.`;
        }

        updateTypeFields();
    }

    function updateBalance() {
        const type = typeSelect.value;
        const itemId = itemSelect.value;
        const warehouseId = originSelect.value;

        if (
            !["exit", "transfer", "possession"].includes(type) ||
            !itemId ||
            !warehouseId
        ) {
            balanceInfo.textContent = "";
            return;
        }

        if (!callbacks.getBalance) return;

        const physicalId = usesPhysicalId()
            ? physicalIdInput.value.trim()
            : null;

        const balance = callbacks.getBalance(
            itemId,
            warehouseId,
            physicalId
        );

        const unit = getSelectedItem()?.dataset.unit || "UN";

        balanceInfo.textContent = usesPhysicalId() && physicalId
            ? `Saldo disponível para ${physicalId}: ${balance} ${unit}`
            : `Saldo disponível: ${balance} ${unit}`;
    }

    function updateTypeFields() {
        const type = typeSelect.value;
        const mode = getIdentificationMode();

        const individual = mode === "individual";
        const possession = type === "possession";

        const needsOrigin =
            ["exit", "transfer", "possession"].includes(type);

        const needsDestination =
            ["entry", "transfer"].includes(type);

        fields("origin").hidden = !needsOrigin;
        fields("destination").hidden = !needsDestination;

        fields("sender").hidden = type !== "transfer";
        fields("receiver").hidden = type !== "transfer";
        fields("external").hidden = type !== "exit";

        fields("possession").hidden = !possession;
        fields("possession-responsible").hidden = !possession;

        // Somente identificação individual exige ID.
        fields("physical-id").hidden = !individual;

        // Unidade individual sempre movimenta quantidade 1.
        fields("quantity").hidden = individual;

        originSelect.required = needsOrigin;
        destinationSelect.required = needsDestination;

        quantityInput.required = !individual;
        quantityInput.disabled = individual;

        if (individual) {
            quantityInput.value = "1";
        } else {
            quantityInput.disabled = false;
        }

        physicalIdInput.required = individual;
        physicalIdInput.disabled = !individual;

        if (!individual) {
            physicalIdInput.value = "";
        }

        if (physicalIdLabel) {
            physicalIdLabel.textContent = "ID físico";
        }

        if (physicalIdHint) {
            physicalIdHint.textContent =
                "Informe o ID exclusivo da unidade física.";
        }

        modal.querySelector("#transfer-sender").required =
            type === "transfer";

        modal.querySelector("#transfer-receiver").required =
            type === "transfer";

        modal.querySelector("#transfer-external").required =
            type === "exit";

        modal.querySelector("#transfer-possession").required =
            possession;

        modal.querySelector("#transfer-possession-responsible").required =
            possession;

        clearError();
        updateBalance();
    }

    typeSelect.addEventListener("change", updateTypeFields);
    itemSelect.addEventListener("change", updateItemInfo);
    originSelect.addEventListener("change", updateBalance);

    physicalIdInput.addEventListener("input", () => {
        const cursorPosition = physicalIdInput.selectionStart;

        physicalIdInput.value = physicalIdInput.value.toUpperCase();

        if (cursorPosition !== null) {
            physicalIdInput.setSelectionRange(
                cursorPosition,
                cursorPosition
            );
        }

        updateBalance();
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

    form.addEventListener("submit", event => {
        event.preventDefault();
        clearError();

        const option = getSelectedItem();
        const mode = getIdentificationMode();
        const individual = mode === "individual";
        const type = typeSelect.value;

        if (!option?.value) {
            showError("Selecione um item.");
            return;
        }

        if (!type) {
            showError("Selecione o tipo de movimentação.");
            return;
        }
        if (individual && !physicalIdInput.value.trim()) {
            showError("Informe o ID físico da unidade.");
            return;
        }

        if (!individual && Number(quantityInput.value) <= 0) {
            showError("Informe uma quantidade válida.");
            return;
        }

        const formData = new FormData(form);
        const values = Object.fromEntries(formData.entries());

        values.controlType = individual ? "individual" : "quantity";
        values.identificationMode = mode;
        values.unit = option.dataset.unit || "UN";

        values.physicalId = usesPhysicalId()
            ? physicalIdInput.value.trim().toUpperCase()
            : null;

        values.quantity = individual
            ? 1
            : Number(values.quantity);

        if (type === "possession") {
            values.possessionReceiver =
                String(values.possessionReceiver || "").trim();

            values.possessionResponsible =
                String(values.possessionResponsible || "").trim();
        }

        const result = callbacks.onSave?.(values);

        if (!result?.success) {
            showError(
                result?.message ||
                "Não foi possível registrar a movimentação."
            );
            return;
        }

        modal.hidden = true;
        form.reset();

        updateTypeFields();
        updateItemInfo();

        callbacks.onComplete?.();
    });

    updateTypeFields();
}