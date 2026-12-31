

const menus = {
    statistics: {
        title: "Estatísticas",
        options: []
    },

    inventory: {
        title: "Estoque",
        options: [
            {
                id: "warehouses",
                label: "Armazéns",
                icon: "warehouse",
                description: "Gerenciamento dos locais de armazenamento."
            },
            {
                id: "items",
                label: "Itens",
                icon: "package",
                description: "Cadastro e consulta dos itens do estoque."
            },
            {
                id: "movements",
                label: "Movimentação",
                icon: "movement",
                description: "Registro de entradas, saídas e transferências."
            },
            {
                id: "search-item",
                label: "Buscar por item",
                icon: "search",
                description: "Pesquisa rápida de itens do estoque."
            }
        ]
    },

    manufacturing: {
        title: "Fabricação",
        options: [
            {
                id: "bom",
                label: "Lista de materiais",
                icon: "package",
                description: "Materiais usados em cada variável."
            },
            {
                id: "production-orders",
                label: "Ordem de produção",
                icon: "warehouse",
                description: "Planejamento das montagens."
            },
            {
                id: "stock-entries",
                label: "Lançamento no estoque",
                icon: "movement",
                description: "Entrada dos itens fabricados."
            }
        ]
    },

    ownership: {
        title: "Controle de Posse",
        options: []
    },

    inspection: {
        title: "Triagem",
        options: []
    }
};

const icons = {
    warehouse: `
        <path d="M3 10L12 3L21 10V21H3V10Z"/>
        <path d="M8 21V13H16V21"/>
    `,

    package: `
        <path d="M3 7L12 3L21 7L12 11L3 7Z"/>
        <path d="M3 7V17L12 21L21 17V7"/>
        <path d="M12 11V21"/>
    `,

    movement: `
        <path d="M4 8H19M15 4L19 8L15 12"/>
        <path d="M20 16H5M9 12L5 16L9 20"/>
    `,

    search: `
        <circle cx="10.5" cy="10.5" r="6.5"/>
        <path d="M16 16L21 21"/>
    `
};

export function initializeNavigation() {

    const navigation = document.getElementById("navigation");
    const submenu = document.getElementById("submenu");
    const submenuTitle = document.getElementById("submenu-title");
    const submenuOptions = document.getElementById("submenu-options");
    const closeButton = document.getElementById("close-submenu");

    const sidebar = document.getElementById("sidebar");
    const toggleButton = document.getElementById("toggleSidebar");

    if (!navigation || !submenu || !submenuTitle || !submenuOptions) {
        console.error("Elementos da navegação não encontrados.");
        return;
    }

    let openedMenu = null;

    /* CONTROLE DA BARRA LATERAL */

    if (sidebar && toggleButton) {

        toggleButton.addEventListener("click", () => {
            sidebar.classList.toggle("collapsed");

            const collapsed = sidebar.classList.contains("collapsed");

            toggleButton.setAttribute(
                "aria-expanded",
                String(!collapsed)
            );

            toggleButton.setAttribute(
                "aria-label",
                collapsed
                    ? "Expandir barra lateral"
                    : "Recolher barra lateral"
            );
        });

    } else {
        console.warn(
            "Barra lateral ou botão de recolher não encontrados.",
            { sidebar, toggleButton }
        );
    }

    /* SUBMENU */

    function closeSubmenu() {
        submenu.classList.remove("open");
        submenu.setAttribute("aria-hidden", "true");

        navigation.querySelectorAll(".nav-icon").forEach(button => {
            button.classList.remove("active");
            button.setAttribute("aria-expanded", "false");
        });

        openedMenu = null;
    }

    function emitPageChange(menuId, pageId) {
        document.dispatchEvent(
            new CustomEvent("pagechange", {
                detail: {
                    menu: menuId,
                    page: pageId
                }
            })
        );
    }

    function renderSubmenu(menuId) {

        const menu = menus[menuId];

        if (!menu) return;

        submenuTitle.textContent = menu.title;
        submenuOptions.replaceChildren();

        if (menu.options.length === 0) {
            const message = document.createElement("p");

            message.className = "submenu-message";
            message.textContent =
                "Este módulo será desenvolvido em uma próxima etapa.";

            submenuOptions.appendChild(message);
        }

        menu.options.forEach(option => {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "submenu-item";
            button.dataset.page = option.id;

            const svg = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "svg"
            );

            svg.setAttribute("viewBox", "0 0 24 24");
            svg.innerHTML = icons[option.icon];

            const label = document.createElement("span");
            label.textContent = option.label;

            button.append(svg, label);

            button.addEventListener("click", () => {

                submenuOptions.querySelectorAll(".submenu-item")
                    .forEach(item => item.classList.remove("active"));

                button.classList.add("active");

                emitPageChange(menuId, option.id);
            });

            submenuOptions.appendChild(button);
        });

        submenu.classList.add("open");
        submenu.setAttribute("aria-hidden", "false");

        navigation.querySelectorAll(".nav-icon").forEach(button => {

            const active = button.dataset.menu === menuId;

            button.classList.toggle("active", active);
            button.setAttribute("aria-expanded", String(active));
        });

        openedMenu = menuId;
    }

    navigation.addEventListener("click", event => {

    console.log("1. Clique recebido na navegação");

    const button = event.target.closest(".nav-icon");

    console.log("2. Botão identificado:", button);

    if (!button) return;

    const menuId = button.dataset.menu;

    console.log("3. Menu identificado:", menuId);

    if (openedMenu === menuId) {
        closeSubmenu();
        return;
    }

    renderSubmenu(menuId);

    console.log(
        "4. Submenu aberto:",
        submenu.classList.contains("open")
    );
});

    closeButton?.addEventListener("click", closeSubmenu);

    closeSubmenu();
}
