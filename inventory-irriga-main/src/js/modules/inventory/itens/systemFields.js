
/*
 * INVENTORY IRRIGA
 * Biblioteca central de parâmetros do sistema
 *
 * Este arquivo define os campos que podem ser utilizados
 * pelos diferentes módulos da aplicação.
 *
 * Não armazena valores preenchidos pelos usuários.
 * Define somente a estrutura dos parâmetros.
 */


/* =====================================================
   1. TIPOS DE DADOS
===================================================== */

export const SYSTEM_FIELD_TYPES = {
    TEXT: "TEXT",
    INTEGER: "INTEGER",
    DECIMAL: "DECIMAL",
    DATE: "DATE",
    LIST: "LIST",
    BOOLEAN: "BOOLEAN",
    CURRENCY: "CURRENCY",
    REFERENCE: "REFERENCE"
};


/* =====================================================
   2. GRUPOS FUNCIONAIS
===================================================== */

export const SYSTEM_FIELD_GROUPS = [

    {
        id: "identification",
        label: "Identificação",
        description: "Identificação e classificação dos equipamentos."
    },

    {
        id: "energy",
        label: "Elétrica e energia",
        description: "Características elétricas e de alimentação."
    },

    {
        id: "communication",
        label: "Comunicação",
        description: "Protocolos e tecnologias de comunicação."
    },

    {
        id: "hardware",
        label: "Hardware e componentes",
        description: "Componentes físicos e estrutura eletrônica."
    },

    {
        id: "dimensions",
        label: "Dimensões e estrutura",
        description: "Medidas físicas e características estruturais."
    },

    {
        id: "software",
        label: "Software e configuração",
        description: "Versões e configurações de software."
    },

    {
        id: "operation",
        label: "Operação e desempenho",
        description: "Características operacionais e desempenho."
    },

    {
        id: "administrative",
        label: "Administrativo e controle",
        description: "Informações administrativas e de controle."
    }

];


/* =====================================================
   3. BIBLIOTECA DE PARÂMETROS
===================================================== */

export const SYSTEM_FIELDS = [

    /* ---------------------------------------------
       IDENTIFICAÇÃO
    --------------------------------------------- */

    {
        id: "model",
        label: "Modelo",
        group: "identification",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "version",
        label: "Versão",
        group: "identification",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "serial_number",
        label: "Número de série",
        group: "identification",
        type: "TEXT",
        modules: ["inventory", "manufacturing", "inspection"],
        required: false,
        active: true
    },

    {
        id: "manufacturer_code",
        label: "Código do fabricante",
        group: "identification",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "internal_code",
        label: "Código interno",
        group: "identification",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       ELÉTRICA E ENERGIA
    --------------------------------------------- */

    {
        id: "voltage",
        label: "Tensão",
        group: "energy",
        type: "DECIMAL",
        unit: "V",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "current",
        label: "Corrente",
        group: "energy",
        type: "DECIMAL",
        unit: "A",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "power",
        label: "Potência",
        group: "energy",
        type: "DECIMAL",
        unit: "W",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "battery_capacity",
        label: "Capacidade da bateria",
        group: "energy",
        type: "DECIMAL",
        unit: "mAh",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "battery_type",
        label: "Tipo de bateria",
        group: "energy",
        type: "LIST",
        options: [
            "Lítio",
            "Chumbo-ácido",
            "Alcalina",
            "Outra"
        ],
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       COMUNICAÇÃO
    --------------------------------------------- */

    {
        id: "communication_type",
        label: "Tipo de comunicação",
        group: "communication",
        type: "LIST",
        options: [
            "Wi-Fi",
            "Ethernet",
            "Bluetooth",
            "LoRa",
            "Celular",
            "Outro"
        ],
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "communication_protocol",
        label: "Protocolo de comunicação",
        group: "communication",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "frequency",
        label: "Frequência",
        group: "communication",
        type: "DECIMAL",
        unit: "MHz",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "communication_interface",
        label: "Interface de comunicação",
        group: "communication",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       HARDWARE E COMPONENTES
    --------------------------------------------- */

    {
        id: "processor",
        label: "Processador",
        group: "hardware",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "memory",
        label: "Memória",
        group: "hardware",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "electronic_board",
        label: "Placa eletrônica",
        group: "hardware",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "sensors",
        label: "Sensores",
        group: "hardware",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "installed_components",
        label: "Componentes instalados",
        group: "hardware",
        type: "TEXT",
        modules: ["inventory", "manufacturing", "inspection"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       DIMENSÕES E ESTRUTURA
    --------------------------------------------- */

    {
        id: "length",
        label: "Comprimento",
        group: "dimensions",
        type: "DECIMAL",
        unit: "mm",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "width",
        label: "Largura",
        group: "dimensions",
        type: "DECIMAL",
        unit: "mm",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "height",
        label: "Altura",
        group: "dimensions",
        type: "DECIMAL",
        unit: "mm",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "weight",
        label: "Peso",
        group: "dimensions",
        type: "DECIMAL",
        unit: "g",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "material",
        label: "Material",
        group: "dimensions",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       SOFTWARE E CONFIGURAÇÃO
    --------------------------------------------- */

    {
        id: "firmware_version",
        label: "Versão do firmware",
        group: "software",
        type: "TEXT",
        modules: ["inventory", "manufacturing", "inspection"],
        required: false,
        active: true
    },

    {
        id: "software_version",
        label: "Versão do software",
        group: "software",
        type: "TEXT",
        modules: ["inventory", "manufacturing", "inspection"],
        required: false,
        active: true
    },

    {
        id: "operational_configuration",
        label: "Configuração operacional",
        group: "software",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "firewall_version",
        label: "Versão do firewall",
        group: "software",
        type: "TEXT",
        modules: ["inventory", "manufacturing", "inspection"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       OPERAÇÃO E DESEMPENHO
    --------------------------------------------- */

    {
        id: "operating_temperature",
        label: "Temperatura operacional",
        group: "operation",
        type: "DECIMAL",
        unit: "°C",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "operating_range",
        label: "Faixa operacional",
        group: "operation",
        type: "TEXT",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "accuracy",
        label: "Precisão",
        group: "operation",
        type: "DECIMAL",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },

    {
        id: "operational_capacity",
        label: "Capacidade operacional",
        group: "operation",
        type: "DECIMAL",
        modules: ["inventory", "manufacturing"],
        required: false,
        active: true
    },


    /* ---------------------------------------------
       ADMINISTRATIVO E CONTROLE
    --------------------------------------------- */

    {
        id: "responsible",
        label: "Responsável",
        group: "administrative",
        type: "REFERENCE",
        reference: {
            entity: "representatives",
            displayField: "name",
            valueField: "id"
        },
        modules: ["ownership"],
        required: false,
        active: true
    },

    {
        id: "warehouse",
        label: "Armazém",
        group: "administrative",
        type: "REFERENCE",
        reference: {
            entity: "warehouses",
            displayField: "name",
            valueField: "id"
        },
        modules: ["inventory", "movements"],
        required: false,
        active: true
    },

    {
        id: "acquisition_date",
        label: "Data de aquisição",
        group: "administrative",
        type: "DATE",
        modules: ["inventory"],
        required: false,
        active: true
    },

    {
        id: "active_status",
        label: "Ativo",
        group: "administrative",
        type: "BOOLEAN",
        modules: ["inventory", "ownership", "inspection"],
        required: false,
        active: true
    },

    {
        id: "observations",
        label: "Observações",
        group: "administrative",
        type: "TEXT",
        modules: ["inventory", "manufacturing", "ownership", "inspection"],
        required: false,
        active: true
    }

];


/* =====================================================
   4. FUNÇÕES DE CONSULTA
===================================================== */

/**
 * Retorna todos os parâmetros ativos.
 */
export function getSystemFields() {
    return SYSTEM_FIELDS.filter(field => field.active);
}


/**
 * Busca um parâmetro pelo identificador.
 */
export function getSystemFieldById(id) {
    return SYSTEM_FIELDS.find(field => field.id === id) || null;
}


/**
 * Retorna os parâmetros de um grupo funcional.
 */
export function getSystemFieldsByGroup(groupId) {
    return getSystemFields().filter(
        field => field.group === groupId
    );
}


/**
 * Retorna os parâmetros disponíveis para um módulo.
 */
export function getSystemFieldsByModule(moduleId) {
    return getSystemFields().filter(
        field => field.modules.includes(moduleId)
    );
}


/**
 * Retorna um grupo funcional pelo identificador.
 */
export function getSystemFieldGroupById(groupId) {
    return SYSTEM_FIELD_GROUPS.find(
        group => group.id === groupId
    ) || null;
}


/**
 * Retorna o nome de exibição de um tipo.
 */
export function getSystemFieldTypeLabel(type) {

    const labels = {
        TEXT: "Texto",
        INTEGER: "Número inteiro",
        DECIMAL: "Número decimal",
        DATE: "Data",
        LIST: "Lista de opções",
        BOOLEAN: "Sim ou não",
        CURRENCY: "Moeda",
        REFERENCE: "Referência a cadastro"
    };

    return labels[type] || type;
}
