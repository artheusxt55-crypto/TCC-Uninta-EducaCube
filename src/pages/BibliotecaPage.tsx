import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  Heart,
  LogOut,
  Search,
  X,
} from "lucide-react";

import HomeBackground from "../components/home/HomeBackground";
import { IconCube } from "../components/home/icons";
import { usePerformanceMode } from "../hooks/usePerformanceMode";
import { limparConversasLocaisAura } from "../lib/aura-storage";
import {
  type MaterialBiblioteca,
  type OrdenacaoBiblioteca,
  carregarFavoritos,
  carregarRecentes,
  criarUrlPreviewPdf,
  extrairCategorias,
  filtrarMateriais,
  listarBiblioteca,
  obterCandidatosCapa,
  registrarRecente,
  salvarFavoritos,
  urlExternaSegura,
} from "../lib/biblioteca";
import { auth } from "../lib/firebase";
import "../styles/biblioteca.css";

function CapaMaterial({ material }: { material: MaterialBiblioteca }) {
  const candidatos = useMemo(() => obterCandidatosCapa(material), [material]);
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    setIndice(0);
  }, [material.id, candidatos.length]);

  const srcAtual = candidatos[indice] ?? null;

  if (srcAtual) {
    return (
      <img
        src={srcAtual}
        alt={`Capa de ${material.titulo}`}
        className="bib-card__img"
        loading="lazy"
        decoding="async"
        onError={() => setIndice((atual) => atual + 1)}
      />
    );
  }

  return (
    <div className="bib-capa-fallback" aria-hidden="true">
      <span className="bib-capa-fallback__cat">{material.categoria || "Geral"}</span>
      <span className="bib-capa-fallback__titulo">{material.titulo}</span>
      <span className="bib-capa-fallback__autor">
        {material.autor || "Acervo EducaCube"}
      </span>
    </div>
  );
}

export default function BibliotecaPage() {
  const performanceMode = usePerformanceMode();
  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);
  const [materiais, setMateriais] = useState<MaterialBiblioteca[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativaCarga, setTentativaCarga] = useState(0);

  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState<string | null>(null);
  const [ordenacao, setOrdenacao] = useState<OrdenacaoBiblioteca>("relevancia");
  const [apenasFavoritos, setApenasFavoritos] = useState(false);

  const [favoritosIds, setFavoritosIds] = useState<string[]>([]);
  const [recentesIds, setRecentesIds] = useState<string[]>([]);
  const [materialAberto, setMaterialAberto] = useState<MaterialBiblioteca | null>(null);

  const searchId = useId();
  const sortId = useId();
  const modalTitleId = useId();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement>(null);
  const ultimoFocoRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUsuario(u);
    });
    return unsub;
  }, []);

  const uid = usuario?.uid ?? null;
  const identificacaoUsuario =
    usuario?.displayName?.trim() || usuario?.email?.trim() || "";

  useEffect(() => {
    setFavoritosIds(carregarFavoritos(uid));
    setRecentesIds(carregarRecentes(uid));
  }, [uid]);

  useEffect(() => {
    let ativo = true;

    async function buscarAcervo() {
      if (!usuario) {
        return;
      }

      setCarregando(true);
      setErro(null);

      try {
        const lista = await listarBiblioteca(usuario);
        if (!ativo) return;
        setMateriais(lista);
      } catch (e) {
        if (!ativo) return;
        setErro(
          e instanceof Error && e.message
            ? e.message
            : "Não foi possível carregar o acervo da Biblioteca Digital.",
        );
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    void buscarAcervo();

    return () => {
      ativo = false;
    };
  }, [usuario, tentativaCarga]);

  const favoritosSet = useMemo(() => new Set(favoritosIds), [favoritosIds]);
  const categorias = useMemo(() => extrairCategorias(materiais), [materiais]);

  const materiaisFiltrados = useMemo(
    () =>
      filtrarMateriais(materiais, {
        busca,
        categoria: categoriaAtiva,
        apenasFavoritos,
        favoritos: favoritosSet,
        recentes: recentesIds,
        ordenacao,
      }),
    [materiais, busca, categoriaAtiva, apenasFavoritos, favoritosSet, recentesIds, ordenacao],
  );

  const materiaisRecentes = useMemo(() => {
    if (recentesIds.length === 0 || materiais.length === 0) return [];
    const mapa = new Map(materiais.map((m) => [m.id, m]));
    return recentesIds
      .map((id) => mapa.get(id))
      .filter((item): item is MaterialBiblioteca => Boolean(item))
      .slice(0, 4);
  }, [materiais, recentesIds]);

  const alternarFavorito = useCallback(
    (id: string) => {
      setFavoritosIds((atuais) => {
        const existe = atuais.includes(id);
        const proximos = existe
          ? atuais.filter((item) => item !== id)
          : [id, ...atuais];
        salvarFavoritos(uid, proximos);
        return proximos;
      });
    },
    [uid],
  );

  const abrirLeitor = useCallback(
    (material: MaterialBiblioteca, trigger?: HTMLElement | null) => {
      ultimoFocoRef.current =
        trigger ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      setMaterialAberto(material);
      setRecentesIds(registrarRecente(uid, material.id));
    },
    [uid],
  );

  const fecharLeitor = useCallback(() => {
    setMaterialAberto(null);
    const retorno = ultimoFocoRef.current;
    ultimoFocoRef.current = null;
    if (retorno && typeof retorno.focus === "function") {
      requestAnimationFrame(() => retorno.focus());
    }
  }, []);

  const limparFiltros = useCallback(() => {
    setBusca("");
    setCategoriaAtiva(null);
    setApenasFavoritos(false);
    setOrdenacao("relevancia");
  }, []);

  // Atalho "/" para focar busca (apenas fora de inputs/modais)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (materialAberto) {
        if (event.key === "Escape") {
          event.preventDefault();
          fecharLeitor();
        }
        return;
      }

      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        const alvo = event.target;
        const emCampo =
          alvo instanceof HTMLElement &&
          (alvo.tagName === "INPUT" ||
            alvo.tagName === "TEXTAREA" ||
            alvo.tagName === "SELECT" ||
            alvo.isContentEditable);
        if (!emCampo) {
          event.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [materialAberto, fecharLeitor]);

  // Trava scroll do body e move foco para dentro do modal quando aberto
  useEffect(() => {
    if (!materialAberto) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      closeModalBtnRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = overflowAnterior;
    };
  }, [materialAberto]);

  const previewUrlModal = materialAberto
    ? criarUrlPreviewPdf(materialAberto.url_pdf)
    : null;
  const urlExternaModal = materialAberto
    ? urlExternaSegura(materialAberto.url_pdf)
    : null;

  const temFiltroAtivo =
    Boolean(busca.trim()) || Boolean(categoriaAtiva) || apenasFavoritos;

  const textoContagem = carregando
    ? "Carregando..."
    : temFiltroAtivo
      ? `${materiaisFiltrados.length} de ${materiais.length} materiais`
      : `${materiais.length} ${materiais.length === 1 ? "material" : "materiais"}`;

  return (
    <div className="bib-pagina" data-performance={performanceMode}>
      <a href="#acervo-biblioteca" className="bib-skip-link">
        Pular para o acervo
      </a>

      <HomeBackground />

      <header className="bib-header">
        <div className="bib-header__inner">
          <a href="/" className="bib-brand" aria-label="EducaCube — Início">
            <IconCube className="bib-brand__cube" />
            <span className="bib-brand__name">
              Educa<span className="bib-brand__accent">Cube</span>
            </span>
            <span className="bib-brand__sep" aria-hidden="true" />
            <span className="bib-brand__area">Biblioteca</span>
          </a>

          <div className="bib-header__right">
            <nav className="bib-header__nav" aria-label="Navegação">
              <a href="/" className="bib-nav-link">
                Início
              </a>
              <a href="/aura" className="bib-nav-link">
                AURA
              </a>
            </nav>

            {identificacaoUsuario && (
              <div className="bib-user-chip" title={identificacaoUsuario}>
                <span>{identificacaoUsuario}</span>
              </div>
            )}

            <button
              type="button"
              className="bib-btn bib-btn--glass bib-btn--sm"
              onClick={() => {
                limparConversasLocaisAura();
                void auth.signOut();
              }}
            >
              <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="bib-main">
        <section className="bib-intro" aria-labelledby="bib-title">
          <div>
            <h1 id="bib-title" className="bib-title">
              Biblioteca Digital
            </h1>
            <p className="bib-subtitle">
              Acervo pedagógico, referências curriculares e materiais de estudo
              disponíveis para consulta imediata.
            </p>
          </div>

          <p className="bib-count" aria-live="polite">
            {textoContagem}
          </p>
        </section>

        <section className="bib-controls" aria-label="Busca e filtros do acervo">
          <div className="bib-controls__top">
            <div className="bib-search">
              <Search
                size={17}
                strokeWidth={1.75}
                aria-hidden="true"
                className="bib-search__icon"
              />
              <label htmlFor={searchId} className="sr-only">
                Pesquisar por título, autor ou categoria
              </label>
              <input
                ref={searchInputRef}
                id={searchId}
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Pesquisar por título, autor ou categoria..."
                className="bib-search__input"
              />
              {busca ? (
                <button
                  type="button"
                  className="bib-search__clear"
                  aria-label="Limpar busca"
                  onClick={() => {
                    setBusca("");
                    searchInputRef.current?.focus();
                  }}
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : (
                <kbd className="bib-search__kbd" aria-hidden="true">
                  /
                </kbd>
              )}
            </div>

            <div className="bib-controls__group">
              <label htmlFor={sortId} className="sr-only">
                Ordenar materiais
              </label>
              <select
                id={sortId}
                value={ordenacao}
                onChange={(e) =>
                  setOrdenacao(e.target.value as OrdenacaoBiblioteca)
                }
                className="bib-select"
              >
                <option value="relevancia">Relevância</option>
                <option value="az">A–Z</option>
                <option value="recentes">Recentes</option>
              </select>

              <button
                type="button"
                className="bib-btn bib-btn--glass bib-fav-toggle"
                aria-pressed={apenasFavoritos}
                onClick={() => setApenasFavoritos((atual) => !atual)}
              >
                <Heart
                  size={16}
                  strokeWidth={1.75}
                  fill={apenasFavoritos ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                <span>Favoritos</span>
                {favoritosIds.length > 0 && (
                  <span className="bib-mono-num">{favoritosIds.length}</span>
                )}
              </button>
            </div>
          </div>

          {!carregando && !erro && categorias.length > 0 && (
            <div
              className="bib-categories"
              role="group"
              aria-label="Filtrar por categoria"
            >
              <button
                type="button"
                className="bib-cat-pill"
                aria-pressed={categoriaAtiva === null}
                onClick={() => setCategoriaAtiva(null)}
              >
                <span>Todas</span>
                <span className="bib-mono-num">{materiais.length}</span>
              </button>

              {categorias.map((cat) => (
                <button
                  key={cat.nome}
                  type="button"
                  className="bib-cat-pill"
                  aria-pressed={categoriaAtiva === cat.nome}
                  onClick={() =>
                    setCategoriaAtiva((atual) =>
                      atual === cat.nome ? null : cat.nome,
                    )
                  }
                >
                  <span>{cat.nome}</span>
                  <span className="bib-mono-num">{cat.total}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {!carregando && !erro && !busca.trim() && materiaisRecentes.length > 0 && (
          <section
            className="bib-recentes"
            aria-label="Lidos recentemente"
          >
            <h2 className="bib-section-label">Lidos recentemente</h2>
            <div className="bib-recentes__list">
              {materiaisRecentes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="bib-recent-chip"
                  onClick={(e) => abrirLeitor(item, e.currentTarget)}
                >
                  <BookOpen
                    size={15}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="bib-recent-chip__icon"
                  />
                  <span className="bib-recent-chip__title">{item.titulo}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section
          id="acervo-biblioteca"
          tabIndex={-1}
          className="bib-acervo"
          aria-label="Acervo de materiais"
          aria-busy={carregando}
        >
          {carregando ? (
            <>
              <span className="sr-only">Carregando acervo da biblioteca...</span>
              <div className="bib-grid" aria-hidden="true">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="bib-card bib-card--skeleton">
                    <div className="bib-card__media" />
                    <div className="bib-card__body">
                      <div className="bib-skeleton bib-skeleton--cat" />
                      <div className="bib-skeleton bib-skeleton--title" />
                      <div className="bib-skeleton bib-skeleton--author" />
                      <div className="bib-card__actions">
                        <div className="bib-skeleton bib-skeleton--btn" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : erro ? (
            <div className="bib-state bib-state--erro" role="alert">
              <AlertCircle
                size={26}
                strokeWidth={1.6}
                aria-hidden="true"
                className="bib-state__icon"
              />
              <h2 className="bib-state__title">
                Não foi possível carregar o acervo
              </h2>
              <p className="bib-state__desc">{erro}</p>
              <button
                type="button"
                className="bib-btn bib-btn--pill"
                onClick={() => setTentativaCarga((n) => n + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : materiaisFiltrados.length === 0 ? (
            <div className="bib-state">
              <BookOpen
                size={26}
                strokeWidth={1.6}
                aria-hidden="true"
                className="bib-state__icon"
              />
              <h2 className="bib-state__title">
                {materiais.length === 0
                  ? "Nenhum material disponível no momento"
                  : "Nenhum material encontrado"}
              </h2>
              <p className="bib-state__desc">
                {materiais.length === 0
                  ? "O acervo institucional ainda não possui obras publicadas para consulta."
                  : "Tente ajustar o termo de busca, a categoria selecionada ou o filtro de favoritos."}
              </p>
              {temFiltroAtivo && (
                <button
                  type="button"
                  className="bib-btn bib-btn--pill"
                  onClick={limparFiltros}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="bib-grid">
              {materiaisFiltrados.map((material) => {
                const ehFavorito = favoritosSet.has(material.id);

                return (
                  <article key={material.id} className="bib-card">
                    <div className="bib-card__media">
                      <CapaMaterial material={material} />

                      <button
                        type="button"
                        className="bib-fav-btn"
                        aria-pressed={ehFavorito}
                        aria-label={
                          ehFavorito
                            ? `Remover ${material.titulo} dos favoritos`
                            : `Adicionar ${material.titulo} aos favoritos`
                        }
                        onClick={() => alternarFavorito(material.id)}
                      >
                        <Heart
                          size={17}
                          strokeWidth={1.75}
                          fill={ehFavorito ? "currentColor" : "none"}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="bib-card__body">
                      <span className="bib-card__cat">
                        {material.categoria || "Geral"}
                      </span>

                      <h2 className="bib-card__title">{material.titulo}</h2>

                      <p className="bib-card__author">
                        {material.autor || "Acervo EducaCube"}
                      </p>

                      <div className="bib-card__actions">
                        <button
                          type="button"
                          className="bib-btn bib-btn--pill bib-card__read"
                          onClick={(e) =>
                            abrirLeitor(material, e.currentTarget)
                          }
                        >
                          Ler material
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {materialAberto && (
        <div
          className="bib-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              fecharLeitor();
            }
          }}
        >
          <div
            className="bib-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
          >
            <div className="bib-modal__head">
              <div className="bib-modal__meta">
                <p className="bib-modal__cat">
                  {materialAberto.categoria || "Geral"}
                </p>
                <h2 id={modalTitleId} className="bib-modal__title">
                  {materialAberto.titulo}
                </h2>
                {materialAberto.autor && (
                  <p className="bib-modal__author">{materialAberto.autor}</p>
                )}
              </div>

              <div className="bib-modal__actions">
                {urlExternaModal && (
                  <a
                    href={urlExternaModal}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="bib-btn bib-btn--pill bib-btn--sm"
                  >
                    <span>Abrir em nova aba</span>
                    <ExternalLink
                      size={14}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </a>
                )}

                <button
                  ref={closeModalBtnRef}
                  type="button"
                  className="bib-btn bib-btn--glass bib-btn--sm"
                  onClick={fecharLeitor}
                >
                  <X size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Fechar</span>
                </button>
              </div>
            </div>

            <div className="bib-modal__body">
              {previewUrlModal ? (
                <iframe
                  src={previewUrlModal}
                  title={`Leitura de ${materialAberto.titulo}`}
                  className="bib-modal__iframe"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />
              ) : (
                <div className="bib-modal__fallback">
                  <AlertCircle
                    size={24}
                    strokeWidth={1.6}
                    aria-hidden="true"
                    className="bib-state__icon"
                  />
                  <h3 className="bib-state__title">
                    Arquivo indisponível para leitura incorporada
                  </h3>
                  <p className="bib-state__desc">
                    Este material não possui um link de PDF configurado no
                    acervo.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
