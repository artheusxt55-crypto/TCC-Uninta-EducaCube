import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  LayoutGrid,
  List,
  LogOut,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Trash2,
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
  normalizarTexto,
  obterCandidatosCapa,
  obterChaveUsuarioBiblioteca,
  registrarRecente,
  salvarFavoritos,
  urlExternaSegura,
} from "../lib/biblioteca";
import { auth } from "../lib/firebase";
import "../styles/biblioteca.css";

type ModoVisualizacao = "estante" | "fichario";

const VIEW_STORAGE_KEY = "educacube_cubeteca_view";

function lerModoInicial(): ModoVisualizacao {
  if (typeof window === "undefined") return "estante";
  try {
    const salvo = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return salvo === "fichario" ? "fichario" : "estante";
  } catch {
    return "estante";
  }
}

function salvarModoVisualizacao(modo: ModoVisualizacao) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIEW_STORAGE_KEY, modo);
  } catch {
    // Ignora falha de localStorage em modo restrito.
  }
}

function normalizarCaractere(ch: string): string {
  return ch
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function indiceTomEditorial(categoria: string): number {
  let soma = 0;
  const limpo = normalizarTexto(categoria || "geral");
  for (let i = 0; i < limpo.length; i += 1) {
    soma += limpo.charCodeAt(i);
  }
  return soma % 5;
}

function RealceTexto({ texto, busca }: { texto: string; busca: string }) {
  const termo = normalizarTexto(busca);
  if (!termo || !texto) return <>{texto}</>;

  const tokens = Array.from(new Set(termo.split(/\s+/).filter(Boolean)));
  if (tokens.length === 0) return <>{texto}</>;

  const chars = Array.from(texto);
  let normStr = "";
  const normToCharIdx: number[] = [];

  chars.forEach((ch, idx) => {
    const norm = normalizarCaractere(ch);
    for (let j = 0; j < norm.length; j += 1) {
      normStr += norm[j];
      normToCharIdx.push(idx);
    }
  });

  const marcado = new Array<boolean>(chars.length).fill(false);

  for (const tok of tokens) {
    let pos = 0;
    while (pos < normStr.length) {
      const encontrado = normStr.indexOf(tok, pos);
      if (encontrado === -1) break;
      const fim = encontrado + tok.length;
      for (let k = encontrado; k < fim; k += 1) {
        const origIdx = normToCharIdx[k];
        if (origIdx !== undefined) {
          marcado[origIdx] = true;
        }
      }
      pos = fim;
    }
  }

  const segmentos: { trecho: string; destaque: boolean }[] = [];
  let buffer = "";
  let estadoAtual = false;

  chars.forEach((ch, idx) => {
    const flag = marcado[idx];
    if (idx === 0) {
      estadoAtual = flag;
      buffer = ch;
    } else if (flag === estadoAtual) {
      buffer += ch;
    } else {
      segmentos.push({ trecho: buffer, destaque: estadoAtual });
      estadoAtual = flag;
      buffer = ch;
    }
  });

  if (buffer) {
    segmentos.push({ trecho: buffer, destaque: estadoAtual });
  }

  return (
    <>
      {segmentos.map((seg, i) =>
        seg.destaque ? (
          <mark key={i} className="ct-mark">
            {seg.trecho}
          </mark>
        ) : (
          <span key={i}>{seg.trecho}</span>
        ),
      )}
    </>
  );
}

function criarUrlCompartilhamento(id: string): string {
  if (typeof window === "undefined") return `/biblioteca?livro=${encodeURIComponent(id)}`;
  const url = new URL(window.location.href);
  url.searchParams.set("livro", id);
  return url.toString();
}

function sincronizarParametroLivroUrl(id: string | null) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (id) {
    url.searchParams.set("livro", id);
  } else {
    url.searchParams.delete("livro");
  }
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function CapaLivro({
  material,
  codigo,
  interativo = true,
  reduzirMovimento = false,
}: {
  material: MaterialBiblioteca;
  codigo?: string;
  interativo?: boolean;
  reduzirMovimento?: boolean;
}) {
  const candidatos = useMemo(() => obterCandidatosCapa(material), [material]);
  const [indice, setIndice] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    setIndice(0);
  }, [material.id, candidatos.length]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const srcAtual = candidatos[indice] ?? null;
  const tom = indiceTomEditorial(material.categoria);

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interativo || reduzirMovimento || e.pointerType !== "mouse") return;
    const el = stageRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rx = ((0.5 - y) * 7).toFixed(2);
    const ry = ((x - 0.5) * 7).toFixed(2);
    const mx = `${(x * 100).toFixed(1)}%`;
    const my = `${(y * 100).toFixed(1)}%`;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.setProperty("--rx", `${rx}deg`);
      el.style.setProperty("--ry", `${ry}deg`);
      el.style.setProperty("--mx", mx);
      el.style.setProperty("--my", my);
    });
  };

  const handlePointerLeave = () => {
    const el = stageRef.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--mx", "50%");
    el.style.setProperty("--my", "50%");
  };

  return (
    <div
      ref={stageRef}
      className="ct-book-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="ct-book-cover">
        {srcAtual ? (
          <img
            src={srcAtual}
            alt={`Capa de ${material.titulo}`}
            className="ct-book-cover__img"
            loading="lazy"
            decoding="async"
            onError={() => setIndice((atual) => atual + 1)}
          />
        ) : (
          <div
            className={`ct-capa-typo ct-capa-typo--${tom}`}
            aria-hidden="true"
          >
            <div className="ct-capa-typo__top">
              <span className="ct-capa-typo__cat">
                {material.categoria || "Geral"}
              </span>
              {codigo && <span className="ct-capa-typo__code">{codigo}</span>}
            </div>

            <span className="ct-capa-typo__title">{material.titulo}</span>

            <span className="ct-capa-typo__author">
              {material.autor || "Acervo EducaCube"}
            </span>
          </div>
        )}

        <span className="ct-book-glare" aria-hidden="true" />
      </div>
    </div>
  );
}

export default function BibliotecaPage() {
  const performanceMode = usePerformanceMode();
  const [reduzirMovimento, setReduzirMovimento] = useState(false);

  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);
  const [materiais, setMateriais] = useState<MaterialBiblioteca[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativaCarga, setTentativaCarga] = useState(0);

  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState<string | null>(null);
  const [ordenacao, setOrdenacao] = useState<OrdenacaoBiblioteca>("relevancia");
  const [apenasPilha, setApenasPilha] = useState(false);
  const [modoVisualizacao, setModoVisualizacao] =
    useState<ModoVisualizacao>(lerModoInicial);

  const [pilhaIds, setPilhaIds] = useState<string[]>([]);
  const [recentesIds, setRecentesIds] = useState<string[]>([]);

  const [pilhaAberta, setPilhaAberta] = useState(false);
  const [materialAberto, setMaterialAberto] =
    useState<MaterialBiblioteca | null>(null);
  const [fichaVisivel, setFichaVisivel] = useState(true);
  const [avisoDeepLink, setAvisoDeepLink] = useState<string | null>(null);
  const [idCopiado, setIdCopiado] = useState<string | null>(null);
  const [bibliografiaCopiada, setBibliografiaCopiada] = useState(false);

  const searchId = useId();
  const sortId = useId();
  const drawerTitleId = useId();
  const modalTitleId = useId();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const pilhaTriggerRef = useRef<HTMLButtonElement>(null);
  const pilhaCloseRef = useRef<HTMLButtonElement>(null);
  const modalCloseRef = useRef<HTMLButtonElement>(null);
  const ultimoFocoModalRef = useRef<HTMLElement | null>(null);
  const deepLinkResolvidoRef = useRef(false);

  useEffect(() => {
    const anterior = document.title;
    document.title = "CubeTeca · Acervo Pedagógico — EducaCube";
    return () => {
      document.title = anterior;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const atualizar = () => setReduzirMovimento(mq.matches);
    atualizar();
    mq.addEventListener("change", atualizar);
    return () => mq.removeEventListener("change", atualizar);
  }, []);

  // Autenticação é apenas enriquecimento opcional (acesso aberto ao público)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUsuario(u);
    });
    return unsub;
  }, []);

  const chaveUsuario = useMemo(
    () => obterChaveUsuarioBiblioteca(usuario?.uid),
    [usuario?.uid],
  );
  const identificacaoUsuario =
    usuario?.displayName?.trim() || usuario?.email?.trim() || "";

  useEffect(() => {
    setPilhaIds(carregarFavoritos(chaveUsuario));
    setRecentesIds(carregarRecentes(chaveUsuario));
  }, [chaveUsuario]);

  // Carga pública imediata no mount (nunca bloqueia visitante)
  useEffect(() => {
    let ativo = true;

    async function buscarAcervo() {
      setCarregando(true);
      setErro(null);

      try {
        const lista = await listarBiblioteca(auth.currentUser);
        if (!ativo) return;
        setMateriais(lista);
      } catch (e) {
        if (!ativo) return;
        setErro(
          e instanceof Error && e.message
            ? e.message
            : "Não foi possível carregar o acervo da CubeTeca.",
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
  }, [tentativaCarga]);

  // Deep-link inicial ?livro=<id>
  useEffect(() => {
    if (carregando || erro || deepLinkResolvidoRef.current) return;
    deepLinkResolvidoRef.current = true;

    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const idLivro = params.get("livro")?.trim();
    if (!idLivro) return;

    const encontrado = materiais.find((m) => m.id === idLivro);
    if (encontrado) {
      setMaterialAberto(encontrado);
      setRecentesIds(registrarRecente(chaveUsuario, encontrado.id));
    } else {
      setAvisoDeepLink(
        "A obra indicada no link não foi encontrada no acervo atual.",
      );
      sincronizarParametroLivroUrl(null);
    }
  }, [carregando, erro, materiais, chaveUsuario]);

  const pilhaSet = useMemo(() => new Set(pilhaIds), [pilhaIds]);
  const categorias = useMemo(() => extrairCategorias(materiais), [materiais]);

  const materiaisFiltrados = useMemo(
    () =>
      filtrarMateriais(materiais, {
        busca,
        categoria: categoriaAtiva,
        apenasFavoritos: apenasPilha,
        favoritos: pilhaSet,
        recentes: recentesIds,
        ordenacao,
      }),
    [materiais, busca, categoriaAtiva, apenasPilha, pilhaSet, recentesIds, ordenacao],
  );

  const pilhaMateriais = useMemo(() => {
    if (pilhaIds.length === 0 || materiais.length === 0) return [];
    const mapa = new Map(materiais.map((m) => [m.id, m]));
    return pilhaIds
      .map((id) => mapa.get(id))
      .filter((item): item is MaterialBiblioteca => Boolean(item));
  }, [materiais, pilhaIds]);

  const recentesMateriais = useMemo(() => {
    if (recentesIds.length === 0 || materiais.length === 0) return [];
    const mapa = new Map(materiais.map((m) => [m.id, m]));
    return recentesIds
      .map((id) => mapa.get(id))
      .filter((item): item is MaterialBiblioteca => Boolean(item));
  }, [materiais, recentesIds]);

  const obraEmFoco = useMemo(() => {
    if (busca.trim() || apenasPilha || materiaisFiltrados.length === 0) {
      return null;
    }

    const recenteNaLista = recentesMateriais.find((item) =>
      materiaisFiltrados.some((m) => m.id === item.id),
    );
    if (recenteNaLista) {
      return { material: recenteNaLista, retomada: true };
    }

    const comDescricao = materiaisFiltrados.find(
      (m) => m.descricao.trim().length > 20,
    );
    return {
      material: comDescricao ?? materiaisFiltrados[0],
      retomada: false,
    };
  }, [busca, apenasPilha, materiaisFiltrados, recentesMateriais]);

  const alternarPilha = useCallback(
    (id: string) => {
      setPilhaIds((atuais) => {
        const existe = atuais.includes(id);
        const proximos = existe
          ? atuais.filter((item) => item !== id)
          : [id, ...atuais];
        salvarFavoritos(chaveUsuario, proximos);
        return proximos;
      });
    },
    [chaveUsuario],
  );

  const alterarModo = useCallback((modo: ModoVisualizacao) => {
    setModoVisualizacao(modo);
    salvarModoVisualizacao(modo);
  }, []);

  const abrirLeitor = useCallback(
    (material: MaterialBiblioteca, trigger?: HTMLElement | null) => {
      if (!materialAberto) {
        ultimoFocoModalRef.current =
          trigger ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null);
      }
      setPilhaAberta(false);
      setAvisoDeepLink(null);
      setMaterialAberto(material);
      setRecentesIds(registrarRecente(chaveUsuario, material.id));
      sincronizarParametroLivroUrl(material.id);
    },
    [chaveUsuario, materialAberto],
  );

  const fecharLeitor = useCallback(() => {
    setMaterialAberto(null);
    sincronizarParametroLivroUrl(null);
    const retorno = ultimoFocoModalRef.current;
    ultimoFocoModalRef.current = null;
    if (retorno && typeof retorno.focus === "function") {
      requestAnimationFrame(() => retorno.focus());
    }
  }, []);

  const fecharDrawerPilha = useCallback(() => {
    setPilhaAberta(false);
    requestAnimationFrame(() => pilhaTriggerRef.current?.focus());
  }, []);

  const copiarTexto = useCallback(async (texto: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
        return true;
      }
    } catch {
      // Fallback abaixo se clipboard API for negada.
    }
    return false;
  }, []);

  const copiarLinkObra = useCallback(
    async (id: string) => {
      const ok = await copiarTexto(criarUrlCompartilhamento(id));
      if (ok) {
        setIdCopiado(id);
        window.setTimeout(() => {
          setIdCopiado((atual) => (atual === id ? null : atual));
        }, 2200);
      }
    },
    [copiarTexto],
  );

  const copiarBibliografiaPilha = useCallback(async () => {
    if (pilhaMateriais.length === 0) return;
    const linhas = pilhaMateriais.map(
      (m, idx) =>
        `${idx + 1}. ${m.titulo}${m.autor ? ` — ${m.autor}` : ""} (${m.categoria || "Geral"})\n   ${criarUrlCompartilhamento(m.id)}`,
    );
    const ok = await copiarTexto(linhas.join("\n\n"));
    if (ok) {
      setBibliografiaCopiada(true);
      window.setTimeout(() => setBibliografiaCopiada(false), 2400);
    }
  }, [pilhaMateriais, copiarTexto]);

  const limparFiltros = useCallback(() => {
    setBusca("");
    setCategoriaAtiva(null);
    setApenasPilha(false);
    setOrdenacao("relevancia");
  }, []);

  const indiceLeituraAtual = useMemo(() => {
    if (!materialAberto) return -1;
    return materiaisFiltrados.findIndex((m) => m.id === materialAberto.id);
  }, [materialAberto, materiaisFiltrados]);

  const irParaAdjacente = useCallback(
    (delta: number) => {
      if (indiceLeituraAtual === -1 || materiaisFiltrados.length <= 1) return;
      const proximoIdx =
        (indiceLeituraAtual + delta + materiaisFiltrados.length) %
        materiaisFiltrados.length;
      const alvo = materiaisFiltrados[proximoIdx];
      if (alvo) {
        abrirLeitor(alvo);
      }
    },
    [indiceLeituraAtual, materiaisFiltrados, abrirLeitor],
  );

  // Atalhos globais: /, Ctrl/Cmd+K para busca; Escape / Setas no leitor / drawer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (materialAberto) {
        if (event.key === "Escape") {
          event.preventDefault();
          fecharLeitor();
          return;
        }
        const alvo = event.target;
        const emCampo =
          alvo instanceof HTMLElement &&
          (alvo.tagName === "INPUT" ||
            alvo.tagName === "TEXTAREA" ||
            alvo.tagName === "SELECT");
        if (!emCampo && event.key === "ArrowLeft") {
          event.preventDefault();
          irParaAdjacente(-1);
        } else if (!emCampo && event.key === "ArrowRight") {
          event.preventDefault();
          irParaAdjacente(1);
        }
        return;
      }

      if (pilhaAberta && event.key === "Escape") {
        event.preventDefault();
        fecharDrawerPilha();
        return;
      }

      const atalhoCmdK =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      const atalhoBarra =
        event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;

      if (atalhoCmdK) {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (atalhoBarra) {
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
  }, [
    materialAberto,
    pilhaAberta,
    fecharLeitor,
    fecharDrawerPilha,
    irParaAdjacente,
  ]);

  // Foco e bloqueio de scroll no modal de leitura
  useEffect(() => {
    if (!materialAberto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => modalCloseRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
    };
  }, [materialAberto]);

  // Foco e bloqueio de scroll no drawer Pilha de Estudos
  useEffect(() => {
    if (!pilhaAberta) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => pilhaCloseRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
    };
  }, [pilhaAberta]);

  const temFiltroAtivo =
    Boolean(busca.trim()) || Boolean(categoriaAtiva) || apenasPilha;

  const previewUrlModal = materialAberto
    ? criarUrlPreviewPdf(materialAberto.url_pdf)
    : null;
  const urlExternaModal = materialAberto
    ? urlExternaSegura(materialAberto.url_pdf)
    : null;

  return (
    <div className="ct-pagina" data-performance={performanceMode}>
      <a href="#acervo-biblioteca" className="ct-skip-link">
        Pular para o acervo
      </a>

      <HomeBackground />
      <div className="ct-backdrop-veil" aria-hidden="true" />

      <header className="ct-header">
        <div className="ct-header__inner">
          <a href="/" className="ct-brand" aria-label="EducaCube · CubeTeca">
            <IconCube className="ct-brand__cube" />
            <span className="ct-brand__name">
              Educa<span className="ct-brand__accent">Cube</span>
            </span>
            <span className="ct-brand__slash" aria-hidden="true">
              /
            </span>
            <span className="ct-brand__area">CubeTeca</span>
          </a>

          <div className="ct-header__right">
            <nav className="ct-header__nav" aria-label="Navegação">
              <a href="/" className="ct-nav-link">
                Início
              </a>
              <a href="/aura" className="ct-nav-link">
                AURA
              </a>
            </nav>

            <button
              ref={pilhaTriggerRef}
              type="button"
              className="ct-btn ct-btn--glass ct-btn--sm"
              aria-expanded={pilhaAberta}
              aria-controls="ct-drawer-pilha"
              onClick={() => setPilhaAberta(true)}
            >
              <Bookmark size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>
                Pilha<span className="ct-hide-mobile"> de Estudos</span>
              </span>
              <span className="ct-badge-count">{pilhaMateriais.length}</span>
            </button>

            {usuario ? (
              <>
                {identificacaoUsuario && (
                  <div className="ct-user-chip" title={identificacaoUsuario}>
                    <span>{identificacaoUsuario}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="ct-btn ct-btn--ghost ct-btn--sm"
                  onClick={() => {
                    limparConversasLocaisAura();
                    void auth.signOut();
                  }}
                >
                  <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Sair</span>
                </button>
              </>
            ) : (
              <a href="/login" className="ct-btn ct-btn--pill ct-btn--sm">
                Entrar
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="ct-main">
        {/* Cabeçalho Editorial Compacto da CubeTeca */}
        <section className="ct-masthead-top" aria-labelledby="ct-title">
          <div className="ct-masthead-top__lead">
            <div className="ct-masthead-top__title-row">
              <h1 id="ct-title" className="ct-title">
                CubeTeca
              </h1>

              <p className="ct-inline-stats" aria-live="polite">
                {carregando
                  ? "Carregando acervo..."
                  : `${materiais.length} ${materiais.length === 1 ? "obra" : "obras"} · ${categorias.length} ${categorias.length === 1 ? "área" : "áreas"}${temFiltroAtivo ? ` · exibindo ${materiaisFiltrados.length}` : ""}`}
              </p>
            </div>

            <p className="ct-subtitle">
              Acervo aberto de pedagogia, didática e neuroeducação para preparar
              aulas e consultas em sala.
            </p>
          </div>

          <div className="ct-search">
            <Search
              size={17}
              strokeWidth={1.75}
              aria-hidden="true"
              className="ct-search__icon"
            />
            <label htmlFor={searchId} className="ct-sr-only">
              Pesquisar por título, autor ou área
            </label>
            <input
              ref={searchInputRef}
              id={searchId}
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar obra, autor ou área..."
              className={`ct-search__input ${busca ? "has-value" : ""}`}
            />
            {busca ? (
              <button
                type="button"
                className="ct-search__clear"
                aria-label="Limpar busca"
                onClick={() => {
                  setBusca("");
                  searchInputRef.current?.focus();
                }}
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="ct-search__kbd" aria-hidden="true">
                / ou Ctrl K
              </kbd>
            )}
          </div>
        </section>

        {avisoDeepLink && (
          <div className="ct-notice" role="status">
            <span>{avisoDeepLink}</span>
            <button
              type="button"
              className="ct-btn ct-btn--glass ct-btn--sm"
              onClick={() => setAvisoDeepLink(null)}
            >
              Dispensar
            </button>
          </div>
        )}

        {/* Obra em Foco (Destaque Pedagógico) */}
        {!carregando && !erro && obraEmFoco && (
          <section
            className="ct-featured"
            aria-label={
              obraEmFoco.retomada ? "Retomar leitura" : "Obra em foco"
            }
          >
            <CapaLivro
              material={obraEmFoco.material}
              reduzirMovimento={reduzirMovimento}
            />

            <div className="ct-featured__info">
              <div className="ct-featured__meta">
                <span className="ct-featured__tag">
                  {obraEmFoco.retomada ? "Retomar leitura" : "Obra em foco"}
                </span>
                <span className="ct-featured__cat">
                  · {obraEmFoco.material.categoria || "Geral"}
                </span>
              </div>

              <h2 className="ct-featured__title">
                {obraEmFoco.material.titulo}
              </h2>

              <p className="ct-featured__author">
                {obraEmFoco.material.autor || "Acervo EducaCube"}
              </p>

              <p className="ct-featured__desc">
                {obraEmFoco.material.descricao ||
                  "Obra integrante da curadoria pedagógica da CubeTeca para estudo e fundamentação de aulas."}
              </p>

              <div className="ct-featured__actions">
                <button
                  type="button"
                  className="ct-btn ct-btn--pill"
                  onClick={(e) =>
                    abrirLeitor(obraEmFoco.material, e.currentTarget)
                  }
                >
                  <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Abrir na Sala de Leitura</span>
                </button>

                <button
                  type="button"
                  className="ct-btn ct-btn--glass"
                  aria-pressed={pilhaSet.has(obraEmFoco.material.id)}
                  onClick={() => alternarPilha(obraEmFoco.material.id)}
                >
                  <Bookmark
                    size={16}
                    strokeWidth={1.75}
                    fill={
                      pilhaSet.has(obraEmFoco.material.id)
                        ? "currentColor"
                        : "none"
                    }
                    aria-hidden="true"
                  />
                  <span>
                    {pilhaSet.has(obraEmFoco.material.id)
                      ? "Na Pilha"
                      : "Guardar na Pilha"}
                  </span>
                </button>

                <button
                  type="button"
                  className="ct-btn ct-btn--ghost ct-btn--sm"
                  onClick={() => void copiarLinkObra(obraEmFoco.material.id)}
                >
                  {idCopiado === obraEmFoco.material.id ? (
                    <Check size={15} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {idCopiado === obraEmFoco.material.id
                      ? "Link copiado"
                      : "Copiar link"}
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Barra de Consulta & Alternador Estante / Fichário */}
        <section className="ct-toolbar" aria-label="Controles do acervo">
          <div className="ct-toolbar__top">
            <div className="ct-toolbar__left">
              <div
                className="ct-view-switch"
                role="group"
                aria-label="Modo de visualização"
              >
                <button
                  type="button"
                  className="ct-view-btn"
                  aria-pressed={modoVisualizacao === "estante"}
                  onClick={() => alterarModo("estante")}
                >
                  <LayoutGrid size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Estante</span>
                </button>

                <button
                  type="button"
                  className="ct-view-btn"
                  aria-pressed={modoVisualizacao === "fichario"}
                  onClick={() => alterarModo("fichario")}
                >
                  <List size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Fichário</span>
                </button>
              </div>

              <button
                type="button"
                className="ct-btn ct-btn--glass ct-btn--sm ct-pilha-filter"
                aria-pressed={apenasPilha}
                onClick={() => setApenasPilha((v) => !v)}
              >
                <Bookmark
                  size={15}
                  strokeWidth={1.75}
                  fill={apenasPilha ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                <span>Na minha pilha</span>
                <span className="ct-mono">{pilhaMateriais.length}</span>
              </button>
            </div>

            <div className="ct-toolbar__right">
              <label htmlFor={sortId} className="ct-sr-only">
                Ordenar acervo
              </label>
              <select
                id={sortId}
                value={ordenacao}
                onChange={(e) =>
                  setOrdenacao(e.target.value as OrdenacaoBiblioteca)
                }
                className="ct-select"
              >
                <option value="relevancia">Relevância</option>
                <option value="az">A–Z</option>
                <option value="recentes">Recentes</option>
              </select>

              {temFiltroAtivo && (
                <button
                  type="button"
                  className="ct-btn ct-btn--ghost ct-btn--sm"
                  onClick={limparFiltros}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>

          {!carregando && !erro && categorias.length > 0 && (
            <div
              className="ct-categories"
              role="group"
              aria-label="Filtrar por área temática"
            >
              <button
                type="button"
                className="ct-cat-pill"
                aria-pressed={categoriaAtiva === null}
                onClick={() => setCategoriaAtiva(null)}
              >
                <span>Todas as áreas</span>
                <span className="ct-mono">{materiais.length}</span>
              </button>

              {categorias.map((cat) => (
                <button
                  key={cat.nome}
                  type="button"
                  className="ct-cat-pill"
                  aria-pressed={categoriaAtiva === cat.nome}
                  onClick={() =>
                    setCategoriaAtiva((atual) =>
                      atual === cat.nome ? null : cat.nome,
                    )
                  }
                >
                  <span>{cat.nome}</span>
                  <span className="ct-mono">{cat.total}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Acervo (Estante Editorial ou Fichário Catalográfico) */}
        <section
          id="acervo-biblioteca"
          tabIndex={-1}
          aria-label="Acervo da CubeTeca"
          aria-busy={carregando}
        >
          {carregando ? (
            <>
              <span className="ct-sr-only">Carregando acervo da CubeTeca...</span>
              <div className="ct-shelf" aria-hidden="true">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="ct-book">
                    <div className="ct-skeleton-cover" />
                    <div
                      className="ct-skeleton-block"
                      style={{ width: "44%", height: "12px" }}
                    />
                    <div
                      className="ct-skeleton-block"
                      style={{ width: "88%", height: "18px" }}
                    />
                    <div
                      className="ct-skeleton-block"
                      style={{ width: "60%", height: "14px" }}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : erro ? (
            <div className="ct-state ct-state--erro" role="alert">
              <AlertCircle
                size={26}
                strokeWidth={1.6}
                aria-hidden="true"
                style={{ color: "#FCA5A5" }}
              />
              <h2 className="ct-state__title">
                Não foi possível carregar a CubeTeca
              </h2>
              <p className="ct-state__desc">{erro}</p>
              <button
                type="button"
                className="ct-btn ct-btn--pill"
                onClick={() => setTentativaCarga((n) => n + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : materiaisFiltrados.length === 0 ? (
            <div className="ct-state">
              <BookOpen
                size={26}
                strokeWidth={1.6}
                aria-hidden="true"
                style={{ color: "var(--color-lavender, #CCB9F8)" }}
              />
              <h2 className="ct-state__title">
                {materiais.length === 0
                  ? "Acervo em atualização"
                  : "Nenhuma obra corresponde a esta consulta"}
              </h2>
              <p className="ct-state__desc">
                {materiais.length === 0
                  ? "Ainda não há obras publicadas na CubeTeca."
                  : "Ajuste os termos de pesquisa, a área selecionada ou saia do filtro de pilha."}
              </p>
              {temFiltroAtivo && (
                <button
                  type="button"
                  className="ct-btn ct-btn--pill"
                  onClick={limparFiltros}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : modoVisualizacao === "estante" ? (
            <div className="ct-shelf">
              {materiaisFiltrados.map((material, idx) => {
                const codigo = `CT-${String(idx + 1).padStart(2, "0")}`;
                const naPilha = pilhaSet.has(material.id);
                const copiado = idCopiado === material.id;

                return (
                  <article key={material.id} className="ct-book">
                    <button
                      type="button"
                      className="ct-book__cover-btn"
                      aria-label={`Abrir ${material.titulo} na Sala de Leitura`}
                      onClick={(e) => abrirLeitor(material, e.currentTarget)}
                    >
                      <CapaLivro
                        material={material}
                        codigo={codigo}
                        reduzirMovimento={reduzirMovimento}
                      />
                    </button>

                    <div className="ct-book__meta">
                      <span className="ct-book__cat">
                        {material.categoria || "Geral"}
                      </span>

                      <h2 className="ct-book__title">
                        <RealceTexto texto={material.titulo} busca={busca} />
                      </h2>

                      <p className="ct-book__author">
                        <RealceTexto
                          texto={material.autor || "Acervo EducaCube"}
                          busca={busca}
                        />
                      </p>
                    </div>

                    <div className="ct-book__actions">
                      <button
                        type="button"
                        className="ct-book__open"
                        onClick={(e) => abrirLeitor(material, e.currentTarget)}
                      >
                        <span>Ler obra</span>
                        <ChevronRight
                          size={15}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>

                      <div className="ct-book__icon-group">
                        <button
                          type="button"
                          className="ct-icon-btn"
                          aria-pressed={naPilha}
                          aria-label={
                            naPilha
                              ? `Remover ${material.titulo} da Pilha de Estudos`
                              : `Guardar ${material.titulo} na Pilha de Estudos`
                          }
                          onClick={() => alternarPilha(material.id)}
                        >
                          <Bookmark
                            size={16}
                            strokeWidth={1.75}
                            fill={naPilha ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          className={`ct-icon-btn ${copiado ? "is-active" : ""}`}
                          aria-label={
                            copiado
                              ? `Link de ${material.titulo} copiado`
                              : `Copiar link de ${material.titulo}`
                          }
                          onClick={() => void copiarLinkObra(material.id)}
                        >
                          {copiado ? (
                            <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <ol className="ct-ledger" aria-label="Fichário catalográfico">
              {materiaisFiltrados.map((material, idx) => {
                const codigo = String(idx + 1).padStart(2, "0");
                const naPilha = pilhaSet.has(material.id);
                const copiado = idCopiado === material.id;

                return (
                  <li key={material.id} className="ct-ledger-row">
                    <span className="ct-ledger-row__num">{codigo}</span>

                    <div className="ct-ledger-row__thumb" aria-hidden="true">
                      <CapaLivro
                        material={material}
                        interativo={false}
                        reduzirMovimento
                      />
                    </div>

                    <div className="ct-ledger-row__body">
                      <div className="ct-ledger-row__top">
                        <span className="ct-ledger-row__cat">
                          {material.categoria || "Geral"}
                        </span>
                        <span className="ct-ledger-row__author">
                          <RealceTexto
                            texto={material.autor || "Acervo EducaCube"}
                            busca={busca}
                          />
                        </span>
                      </div>

                      <h2 className="ct-ledger-row__title">
                        <RealceTexto texto={material.titulo} busca={busca} />
                      </h2>

                      {material.descricao && (
                        <p className="ct-ledger-row__desc">
                          <RealceTexto
                            texto={material.descricao}
                            busca={busca}
                          />
                        </p>
                      )}
                    </div>

                    <div className="ct-ledger-row__actions">
                      <button
                        type="button"
                        className="ct-btn ct-btn--pill ct-btn--sm"
                        onClick={(e) => abrirLeitor(material, e.currentTarget)}
                      >
                        Abrir
                      </button>

                      <button
                        type="button"
                        className="ct-icon-btn"
                        aria-pressed={naPilha}
                        aria-label={
                          naPilha
                            ? `Remover ${material.titulo} da Pilha de Estudos`
                            : `Guardar ${material.titulo} na Pilha de Estudos`
                        }
                        onClick={() => alternarPilha(material.id)}
                      >
                        <Bookmark
                          size={16}
                          strokeWidth={1.75}
                          fill={naPilha ? "currentColor" : "none"}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        className={`ct-icon-btn ${copiado ? "is-active" : ""}`}
                        aria-label={
                          copiado
                            ? `Link de ${material.titulo} copiado`
                            : `Copiar link de ${material.titulo}`
                        }
                        onClick={() => void copiarLinkObra(material.id)}
                      >
                        {copiado ? (
                          <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>

      {/* Drawer Lateral: Pilha de Estudos */}
      <div
        className={`ct-drawer-backdrop ${pilhaAberta ? "is-open" : ""}`}
        aria-hidden={!pilhaAberta}
        onClick={fecharDrawerPilha}
      />

      <aside
        id="ct-drawer-pilha"
        role="dialog"
        aria-modal="true"
        aria-labelledby={drawerTitleId}
        aria-hidden={!pilhaAberta}
        className={`ct-drawer ${pilhaAberta ? "is-open" : ""}`}
      >
        <div className="ct-drawer__head">
          <div>
            <h2 id={drawerTitleId} className="ct-drawer__title">
              Pilha de Estudos
            </h2>
            <p className="ct-drawer__sub">
              Referências guardadas para suas aulas e estudos.
            </p>
          </div>

          <button
            ref={pilhaCloseRef}
            type="button"
            className="ct-icon-btn"
            aria-label="Fechar Pilha de Estudos"
            onClick={fecharDrawerPilha}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="ct-drawer__body">
          <section aria-label="Obras guardadas">
            <div className="ct-drawer__section-head">
              <span className="ct-kicker">Na pilha</span>
              <span className="ct-mono">{pilhaMateriais.length}</span>
            </div>

            {pilhaMateriais.length === 0 ? (
              <p className="ct-state__desc">
                Guarde obras clicando no ícone de marcador para montar sua
                bibliografia de aula.
              </p>
            ) : (
              <ul className="ct-drawer__list">
                {pilhaMateriais.map((item) => (
                  <li key={item.id} className="ct-drawer-item">
                    <button
                      type="button"
                      className="ct-drawer-item__open"
                      onClick={(e) => abrirLeitor(item, e.currentTarget)}
                    >
                      <span className="ct-drawer-item__title">
                        {item.titulo}
                      </span>
                      <span className="ct-drawer-item__meta">
                        {item.autor || "Acervo EducaCube"} ·{" "}
                        {item.categoria || "Geral"}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="ct-icon-btn"
                      aria-label={`Remover ${item.titulo} da pilha`}
                      onClick={() => alternarPilha(item.id)}
                    >
                      <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {recentesMateriais.length > 0 && (
            <section aria-label="Lidos recentemente">
              <div className="ct-drawer__section-head">
                <span className="ct-kicker">Lidos recentemente</span>
                <span className="ct-mono">{recentesMateriais.length}</span>
              </div>

              <ul className="ct-drawer__list">
                {recentesMateriais.map((item) => (
                  <li key={item.id} className="ct-drawer-item">
                    <button
                      type="button"
                      className="ct-drawer-item__open"
                      onClick={(e) => abrirLeitor(item, e.currentTarget)}
                    >
                      <span className="ct-drawer-item__title">
                        {item.titulo}
                      </span>
                      <span className="ct-drawer-item__meta">
                        {item.autor || "Acervo EducaCube"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="ct-drawer__foot">
          <button
            type="button"
            className="ct-btn ct-btn--pill"
            disabled={pilhaMateriais.length === 0}
            onClick={() => void copiarBibliografiaPilha()}
          >
            {bibliografiaCopiada ? (
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {bibliografiaCopiada
                ? "Lista copiada"
                : "Copiar lista e links"}
            </span>
          </button>

          <p className="ct-copy-status" aria-live="polite">
            {bibliografiaCopiada
              ? `${pilhaMateriais.length} referência(s) pronta(s) para colar no plano de aula.`
              : ""}
          </p>
        </div>
      </aside>

      {/* Sala de Leitura Imersiva (Modal PDF Acessível) */}
      {materialAberto && (
        <div
          className="ct-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              fecharLeitor();
            }
          }}
        >
          <div
            className="ct-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
          >
            <div className="ct-modal__head">
              <div className="ct-modal__meta">
                <p className="ct-modal__cat">
                  {materialAberto.categoria || "Geral"}
                </p>
                <h2 id={modalTitleId} className="ct-modal__title">
                  {materialAberto.titulo}
                </h2>
              </div>

              <div className="ct-modal__controls">
                {indiceLeituraAtual !== -1 && materiaisFiltrados.length > 1 && (
                  <div className="ct-modal__nav">
                    <button
                      type="button"
                      className="ct-icon-btn"
                      aria-label="Obra anterior (seta esquerda)"
                      onClick={() => irParaAdjacente(-1)}
                    >
                      <ArrowLeft
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>

                    <span className="ct-modal__pos">
                      {indiceLeituraAtual + 1} / {materiaisFiltrados.length}
                    </span>

                    <button
                      type="button"
                      className="ct-icon-btn"
                      aria-label="Próxima obra (seta direita)"
                      onClick={() => irParaAdjacente(1)}
                    >
                      <ArrowRight
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="ct-btn ct-btn--glass ct-btn--sm"
                  aria-pressed={fichaVisivel}
                  onClick={() => setFichaVisivel((v) => !v)}
                >
                  {fichaVisivel ? (
                    <PanelRightClose
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <PanelRightOpen
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <span>Ficha</span>
                </button>

                {urlExternaModal && (
                  <a
                    href={urlExternaModal}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="ct-btn ct-btn--pill ct-btn--sm"
                  >
                    <span>Nova aba</span>
                    <ExternalLink
                      size={14}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </a>
                )}

                <button
                  ref={modalCloseRef}
                  type="button"
                  className="ct-btn ct-btn--glass ct-btn--sm"
                  onClick={fecharLeitor}
                >
                  <X size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Fechar</span>
                </button>
              </div>
            </div>

            <div
              className={`ct-modal__workspace ${fichaVisivel ? "" : "is-focus"}`}
            >
              <div className="ct-modal__viewer">
                {previewUrlModal ? (
                  <iframe
                    src={previewUrlModal}
                    title={`Leitura de ${materialAberto.titulo}`}
                    className="ct-modal__iframe"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                  />
                ) : (
                  <div className="ct-modal__fallback">
                    <AlertCircle
                      size={24}
                      strokeWidth={1.6}
                      aria-hidden="true"
                      style={{ color: "var(--color-lavender, #CCB9F8)" }}
                    />
                    <h3 className="ct-state__title">
                      Arquivo indisponível para leitura incorporada
                    </h3>
                    <p className="ct-state__desc">
                      Esta obra não possui um endereço de PDF válido cadastrado
                      no acervo.
                    </p>
                  </div>
                )}
              </div>

              {fichaVisivel && (
                <aside className="ct-modal__ficha" aria-label="Ficha da obra">
                  <span className="ct-kicker">
                    {materialAberto.categoria || "Geral"}
                  </span>

                  <h3 className="ct-ficha__title">{materialAberto.titulo}</h3>

                  <p className="ct-ficha__author">
                    {materialAberto.autor || "Acervo EducaCube"}
                  </p>

                  <p className="ct-ficha__desc">
                    {materialAberto.descricao ||
                      "Sem sinopse detalhada cadastrada para esta obra."}
                  </p>

                  <div className="ct-ficha__actions">
                    <button
                      type="button"
                      className="ct-btn ct-btn--glass"
                      aria-pressed={pilhaSet.has(materialAberto.id)}
                      onClick={() => alternarPilha(materialAberto.id)}
                    >
                      <Bookmark
                        size={15}
                        strokeWidth={1.75}
                        fill={
                          pilhaSet.has(materialAberto.id)
                            ? "currentColor"
                            : "none"
                        }
                        aria-hidden="true"
                      />
                      <span>
                        {pilhaSet.has(materialAberto.id)
                          ? "Remover da Pilha"
                          : "Guardar na Pilha"}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="ct-btn ct-btn--glass"
                      onClick={() => void copiarLinkObra(materialAberto.id)}
                    >
                      {idCopiado === materialAberto.id ? (
                        <Check size={15} strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span>
                        {idCopiado === materialAberto.id
                          ? "Link da obra copiado"
                          : "Copiar link da obra"}
                      </span>
                    </button>
                  </div>
                </aside>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
