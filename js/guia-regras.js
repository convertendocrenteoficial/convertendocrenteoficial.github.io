// Regras dos guias usadas em várias telas. Sem importar nada, para qualquer arquivo poder usar.
export const ehGuia = (slug) => /^guia-/.test(String(slug || ""));
/** Registro escrito que conta como prática para concluir o guia (junto do Mural e dos desafios) e para o Broto. O banco usa o mesmo número (cc_guia_concluido). */
export const MINIMO_REGISTRO = 40;
export const registroConta = (texto) => String(texto || "").trim().length >= MINIMO_REGISTRO;
/** Reflexão do Espelho a caminho do Cofre: fica só nesta aba e some no "Sair" (prefixo cc-membros). */
export const CHAVE_LEVAR = "cc-membros-levar-conviccao";
