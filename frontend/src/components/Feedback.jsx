export function Carregando({ texto = "Carregando…" }) {
  return (
    <p className="estado" role="status">
      {texto}
    </p>
  );
}

export function Erro({ mensagem, aoTentarDeNovo, id }) {
  return (
    <div className="aviso aviso--erro" role="alert" id={id}>
      <span>{mensagem}</span>
      {aoTentarDeNovo && (
        <button type="button" className="btn btn--pequeno" onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function Vazio({ children, destaque = false }) {
  if (!destaque) return <p className="estado estado--vazio">{children}</p>;
  return (
    <div className="estado estado--vazio estado--destaque">
      <img src="/prumo-simbolo-mono.svg" alt="" width="40" height="40" />
      <p>{children}</p>
    </div>
  );
}
