Regras de negócio do sistema de inventário
24 de dez. de 2026 
Estrutura e cadastro
Estoque e Fabricação compartilham a mesma classificação. O sistema controla múltiplos estoques, com peças para montagem e itens montados.
Nível	Nome no Estoque	Nome na Fabricação
1	Grupo	Grupo
2	Item primário	Modelo
3	Variável	Produto
• R1. Grupo compartilhado: não há classificações independentes por módulo.
• R2. Item primário e Modelo: ocupam o mesmo nível conceitual.
• R3. Variável e Produto: ocupam o mesmo nível conceitual.
• R7. Cadastro não é unidade física: o cadastro define o tipo de material ou produto. A unidade física existe de fato. O ID identifica uma unidade, quando aplicável.
• R9. Produto é uma definição: representa uma configuração fabricável, não uma unidade específica.
Sugestão: usar um único cadastro para os níveis equivalentes, mudando só o nome na tela. Isso evita duplicidade quando um produto fabricado vai para o estoque ou vira componente.
Unidades, identificadores e saldo
• R4. Itens de fabricação: toda unidade física fabricada tem ID único e obrigatório.
• R5. Inventário comum: o ID é opcional.
• R6. Unicidade: um ID não pode ser duplicado.
• R8. Formas de controle: por quantidade, por ID ou combinado, conforme o material.
• R11. Vínculo de identificadores:
    ◦ Um ID pode ser desvinculado de um item e associado depois a outro.
    ◦ Um ID não pode estar em dois ou mais itens ao mesmo tempo.
    ◦ Toda transferência registra o vínculo anterior e o novo.
    ◦ O histórico de uso do ID é preservado.
    ◦ Um ID desvinculado só fica disponível depois de ter a situação registrada.
Sugestões:
• Dar a cada unidade uma chave interna que nunca muda. O ID funciona como etiqueta, com início e fim de cada vínculo.
• Ler a R6 como: um ID só pode ter um vínculo ativo por vez.
• No controle combinado, calcular saldo = unidades identificadas + quantidade sem ID, para não contar em dobro.
• Em unidades fabricadas, permitir a substituição do ID numa única operação ou usar o status “aguardando ID”, que bloqueia movimentações.
Fabricação
• R10. Geração de unidades: a fabricação consome componentes do estoque e gera unidades físicas do produto, cada uma com ID próprio.
Sugestões:
• A montagem é tudo ou nada: consumo dos componentes e criação da unidade na mesma transação.
• Cada unidade registra os componentes, quantidades e IDs usados.
• Se a composição do produto mudar, as unidades antigas mantêm a original.
• Na troca de um componente, a peça antiga recebe um destino: estoque ou descarte.
Movimentações e histórico
O sistema precisa guardar o histórico e permitir alterar os itens montados.
Sugestões:
• Toda mudança registra quem, quando, o quê, origem, destino e motivo, inclusive sem ID.
• O histórico não é editado nem apagado. Um erro se corrige com um lançamento de ajuste.
• A transferência entre estoques sai de um e entra no outro na mesma transação.
• O saldo nunca fica negativo.
• Cada item montado está em um único lugar por vez.
• Desmontar não apaga a unidade, apenas muda o status.
Decisões em aberto
As três primeiras definem a estrutura do banco.
[ ] Uma unidade fabricada pode ficar sem ID depois da desvinculação (R4 x R11)? (não, ao montar uma estação, ela já recebe um ID)
[ ] A unidade terá uma chave interna separada do ID? (o ID sera a chave interna)
[ ] O ID de um componente consumido continua vinculado, como “instalado em X”, ou é liberado? (se o ID é trocado, podemos usar o ID em outro equipamento mas nao é obrigatorio)
[ ] O ID é único no sistema todo ou só dentro do grupo ou produto? (dentro de todo o sistema)
[ ] Onde se define a composição de cada produto? Ela é fixa ou livre? (depende do tipo, existem muitas variaveis, de sensor e comunicação)
[ ] Um item montado pode virar componente de outro? (pode mas como geralmente os itens não tem identificação, não faz diferença)
[ ] Componentes podem ser trocados depois da fabricação? (sim, inclusive é bem comum)
[ ] Alguma peça precisa de lote ou número de série próprio? (por enquanto não, mas futuramente sim)
[ ] A montagem é instantânea ou tem etapas com reserva de peças? (existe toda uma etapa de produção onde precisamos verificar se todas as peças estão em estoque, se não, é solicitada a compra de itens faltantes e ai sim realizada a montagem)
[ ] Quais status uma unidade e um ID podem ter? (Danificada, Em campo, Em estoque)
[ ] “Alterar itens” inclui trocar peças, mudar dados ou ambos? (Ambos)
[ ] Os estoques são só lugares físicos, ou pessoas e clientes também guardam itens? (Pessoas, no nosso caso representantes, podem ter itens vinculados a eles. Atualmente temos 3 estoques fisicos, um em Santa Maria-RS, outro em Formososa-GO, e outro em Portugal, fora isso todas as outras estações estão vinculadas a uma pessoa) 
