
export function initializeNavigation() {

    const sidebar = document.getElementById("sidebar");
    const toggle = document.getElementById("toggleSidebar");

    const buttons = document.querySelectorAll(
        "#navigation button"
    );

    if (!sidebar || !toggle) {
        console.error("Elementos da navegação não encontrados.");
        return;
    }

    // Recolher e expandir barra lateral
    toggle.addEventListener("click", () => {

        sidebar.classList.toggle("collapsed");

        const isCollapsed =
            sidebar.classList.contains("collapsed");

        toggle.setAttribute(
            "aria-label",
            isCollapsed ? "Expandir menu" : "Recolher menu"
        );

    });

    // Navegação entre módulos
    buttons.forEach(button => {

        button.addEventListener("click", () => {

            buttons.forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");

            window.dispatchEvent(
                new CustomEvent("pagechange", {
                    detail: {
                        page: button.dataset.page
                    }
                })
            );

        });

    });

}
