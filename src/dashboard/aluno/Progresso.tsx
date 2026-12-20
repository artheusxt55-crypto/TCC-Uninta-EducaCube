import { Link } from "react-router-dom";
import { Barra, Cabecalho, Carregando, EstadoErro, EstadoVazio, useTitulo } from "../comuns";
import { useAluno } from "./AlunoDados";
import { ROTA } from "./rotas";
import { faixaDeDesempenho, percentual } from "./logica";

const TEXTO_FAIXA = { alto: "Bom desempenho", medio: "Atenção", baixo: "Precisa melhorar" } as const;

export default function Progresso() {
  useTitulo("Progresso");
  const { estado, recarregar } = useAluno();

  if (estado.status === "carregando") return <Carregando linhas={4} rotulo="Carregando progresso…" />;
  if (estado.status === "erro") return <EstadoErro mensagem={estado.mensagem} onTentar={() => void recarregar()} />;

  const p = estado.progresso;
  const faixa = faixaDeDesempenho(p.mediaPercentual);

  return (
    <>
      <Cabecalho titulo="Progresso" descricao="Calculado a partir das suas entregas e das notas dadas pelos professores." />

      {estado.turmas.length === 0 ? (
        <EstadoVazio
          titulo="Sem dados de progresso"
          texto="Entre em uma turma e envie atividades para acompanhar sua evolução."
          acao={
            <Link className="edc-btn edc-btn-primario" to={ROTA.disciplinas}>
              Entrar em uma turma
            </Link>
          }
        />
      ) : (
        <>
          <section className="edc-ledger-metricas" aria-label="Resumo do progresso">
            <div className="edc-ledger-cel">
              <span className="edc-kicker">Média geral</span>
              <span className="edc-ledger-valor">
                {p.mediaPercentual === null ? "—" : `${p.mediaPercentual}`}
                {p.mediaPercentual === null ? null : <span className="edc-ledger-denom">%</span>}
              </span>
              <span className="edc-ledger-nota">
                {faixa ? TEXTO_FAIXA[faixa] : "aparece após a 1ª correção"}
              </span>
            </div>
            <div className="edc-ledger-cel">
              <span className="edc-kicker">Atividades entregues</span>
              <span className="edc-ledger-valor">
                {p.entregues}
                <span className="edc-ledger-denom">/{p.total}</span>
              </span>
              <span className="edc-ledger-nota">
                {percentual(p.entregues, p.total) === null ? "sem atividades ainda" : `${percentual(p.entregues, p.total)}% concluído`}
              </span>
            </div>
            <div className="edc-ledger-cel">
              <span className="edc-kicker">Corrigidas</span>
              <span className="edc-ledger-valor">{p.corrigidas}</span>
              <span className="edc-ledger-nota">com nota publicada</span>
            </div>
          </section>

          <section className="edc-bloco" aria-labelledby="al-pd">
            <div className="edc-bloco-cabeca">
              <div>
                <span className="edc-kicker">Detalhamento</span>
                <h2 id="al-pd">Por disciplina</h2>
              </div>
            </div>
            <ul className="edc-lista-editorial">
              {p.disciplinas.map((d) => (
                <li key={d.turmaId}>
                  <Link
                    className="edc-linha edc-linha-disc"
                    to={`${ROTA.atividades}?disciplina=${encodeURIComponent(d.disciplina)}`}
                  >
                    <span className="edc-item-texto">
                      <span className="edc-item-titulo">{d.disciplina}</span>
                      <span className="edc-item-meta">
                        {d.turma} · {d.entregues} de {d.total} entregues · {d.corrigidas} corrigidas
                      </span>
                    </span>
                    <span className="edc-item-barra edc-item-barra-dupla">
                      <span className="edc-item-meta">Entregas</span>
                      <Barra valor={percentual(d.entregues, d.total)} rotulo={`Entregas em ${d.disciplina}`} />
                      <span className="edc-item-meta">Média</span>
                      <Barra valor={d.mediaPercentual} rotulo={`Média em ${d.disciplina}`} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
