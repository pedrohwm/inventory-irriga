
const STORAGE_PREFIX = "inventory_irriga_";

export function saveData(key, data) {

    try {
        localStorage.setItem(
            STORAGE_PREFIX + key,
            JSON.stringify(data)
        );

        return true;

    } catch (error) {

        console.error("Erro ao salvar dados:", error);
        return false;

    }

}

export function loadData(key, defaultValue = null) {

    try {

        const data = localStorage.getItem(
            STORAGE_PREFIX + key
        );

        return data === null
            ? defaultValue
            : JSON.parse(data);

    } catch (error) {

        console.error("Erro ao carregar dados:", error);
        return defaultValue;

    }

}

export function removeData(key) {

    localStorage.removeItem(STORAGE_PREFIX + key);

}
