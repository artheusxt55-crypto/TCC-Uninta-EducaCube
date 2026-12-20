import { useState } from "react";
import { Link } from "react-router-dom";
import { Cabecalho, Carregando, EstadoErro, EstadoVazio, Selo, useTitulo } from "../comuns";
import { useAluno } from "./AlunoDados";
import { ROTA } from "./rotas";
import { agruparPorDia, atrasadas, dataCurta, textoDaNota, textoDoPrazo, tituloDoDia } from "./logica";

/* Agenda = prazos reais das atividades publicadas. Não existe calendário de eventos inventado. */
export default function Agenda() {
  useTitulo("Agenda");
  const { estado, recarregar } = useAluno();
  const [mostrarConcluidas, setMostrarConcluidas] = useState(false);

  if (estado.status === "carregando") return <Carregando linhas={4} rotulo="Carregando agenda…" />;
  if (estado.status === "erro") return <EstadoErro mensagem={estado.mensagem} onTentar={() => void recarregar()} />;

  const lista = estado.atividades;
  const emAtraso = atrasadas(lista);
  const futuras = agruparPorDia(
    lista.filter((a) => a.prazo && (mostrarConcluidas ? a.status !== "atrasada" : a.status === "pendente")),
  );

  return (
    <>
      <Cabecalho
        titulo="Agenda"
        descricao="Os prazos das suas atividades, em ordem de data."
        acoes={
          <button
            type="button"
            className="edc-filtro"
            aria-pressed={mostrarConcluidas}
            onClick={() => setMostrarConcluidas((v) => !v)}
          >
            {mostrarConcluidas ? "Ocultar concluídas" : "Mostrar entregues e corrigidas"}
          </button>
        }
      />

      {emAtraso.length === 0 && futuras.length === 0 ? (
        <EstadoVazio titulo="Nenhum prazo à vista" texto="Atividades pendentes com prazo aparecem aqui, organizadas por dia." />
      ) : null}

      {emAtraso.length > 0 ? (
        <section className="edc-dia" aria-labelledby="al-ag-atraso">
          <h2 id="al-ag-atraso">Em atraso</h2>
          <ul className="edc-lista-editorial">
            {emAtraso.map((a) => (
              <li key={a.id}>
                <Link className="edc-linha" to={ROTA.atividade(a.id)}>
                  <span className="edc-item-texto">
                    <span className="edc-item-titulo">{a.titulo}</span>
                    <span className="edc-item-meta">
                      {a.disciplina} · {a.turma}
                    </span>
                  </span>
                  <span className="edc-item-lado">
                    <span className="edc-prazo edc-prazo-atrasada">
                      {textoDoPrazo(a.prazo)} · {dataCurta(a.prazo)}
                    </span>
                    <Selo status="atrasada" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {futuras.map(({ dia, itens }) => (
        <section key={dia} className="edc-dia" aria-labelledby={`al-ag-${dia}`}>
          <h2 id={`al-ag-${dia}`}>{tituloDoDia(dia)}</h2>
          <ul className="edc-lista-editorial">
            {itens.map((a) => (
              <li key={a.id}>
                <Link className="edc-linha" to={ROTA.atividade(a.id)}>
                  <span className="edc-item-texto">
                    <span className="edc-item-titulo">{a.titulo}</span>
                    <span className="edc-item-meta">
                      {a.disciplina} · {a.turma}
                    </span>
                  </span>
                  <span className="edc-item-lado">
                    {a.status === "corrigida" ? (
                      <span className="edc-nota-destaque">{textoDaNota(a.nota, a.pontos)}</span>
                    ) : null}
                    <Selo status={a.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
