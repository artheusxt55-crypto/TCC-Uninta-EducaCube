import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Layers,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Trash2,
  Type,
  X,
} from "lucide-react";

import { PerlinNoiseBackground } from "../components/biblioteca/PerlinNoiseBackground";
import { usePerformanceMode } from "../hooks/usePerformanceMode";
import { limparConversasLocaisAura } from "../lib/aura-storage";
import {
  type MaterialBiblioteca,
  type OrdenacaoBiblioteca,
  carregarFavoritos,
  carregarRecentes,
  criarUrlDownloadPdf,
  criarUrlPreviewPdf,
  extrairCategorias,
  filtrarMateriais,
  lerCacheBiblioteca,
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
type VisaoSidebar = "todos" | "pilha" | "recentes";

const VIEW_STORAGE_KEY = "educacube_cubeteca_view";
const FONT_LG_STORAGE_KEY = "educacube_cubeteca_font_lg";
const LOTE_OBRAS = 24;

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

function lerTextoMaiorInicial(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(FONT_LG_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function salvarTextoMaior(ativo: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FONT_LG_STORAGE_KEY, ativo ? "1" : "0");
  } catch {
    // Ignora falha de localStorage em modo restrito.
  }
}

function obterElementosFocaveis(container: HTMLElement): HTMLElement[] {
  const candidatos = Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), iframe[src]',
    ),
  );
  return candidatos.filter(
    (el) =>
      !el.hasAttribute("hidden") &&
      el.getAttribute("aria-hidden") !== "true" &&
      (el.offsetParent !== null || el.getClientRects().length > 0),
  );
}

function gerenciarFocusTrap(
  event: ReactKeyboardEvent<HTMLElement>,
  container: HTMLElement | null,
) {
  if (event.key !== "Tab" || !container) return;
  const focaveis = obterElementosFocaveis(container);
  if (focaveis.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const primeiro = focaveis[0];
  const ultimo = focaveis[focaveis.length - 1];
  const ativo = document.activeElement as HTMLElement | null;

  if (event.shiftKey) {
    if (!ativo || ativo === primeiro || !container.contains(ativo)) {
      event.preventDefault();
      ultimo.focus();
    }
  } else if (!ativo || ativo === ultimo || !container.contains(ativo)) {
    event.preventDefault();
    primeiro.focus();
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
  if (typeof window === "undefined") {
    return `/biblioteca?livro=${encodeURIComponent(id)}`;
  }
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
  prioritaria = false,
}: {
  material: MaterialBiblioteca;
  codigo?: string;
  interativo?: boolean;
  reduzirMovimento?: boolean;
  prioritaria?: boolean;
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
            loading={prioritaria ? "eager" : "lazy"}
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

  const [cacheInicial] = useState<MaterialBiblioteca[] | null>(() =>
    lerCacheBiblioteca(),
  );
  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);
  const [materiais, setMateriais] = useState<MaterialBiblioteca[]>(
    () => cacheInicial ?? [],
  );
  const [carregando, setCarregando] = useState(
    () => (cacheInicial?.length ?? 0) === 0,
  );
  const [erro, setErro] = useState<string | null>(null);
  const [tentativaCarga, setTentativaCarga] = useState(0);

  const [busca, setBusca] = useState("");
  const [visaoSidebar, setVisaoSidebar] = useState<VisaoSidebar>("todos");
  const [categoriaAtiva, setCategoriaAtiva] = useState<string | null>(null);
  const [ordenacao, setOrdenacao] = useState<OrdenacaoBiblioteca>("relevancia");
  const [modoVisualizacao, setModoVisualizacao] =
    useState<ModoVisualizacao>(lerModoInicial);
  const [limiteVisivel, setLimiteVisivel] = useState(LOTE_OBRAS);
  const [textoMaior, setTextoMaior] = useState<boolean>(lerTextoMaiorInicial);
  const [anuncioStatus, setAnuncioStatus] = useState("");

  const [pilhaIds, setPilhaIds] = useState<string[]>([]);
  const [recentesIds, setRecentesIds] = useState<string[]>([]);

  const [sidebarAberta, setSidebarAberta] = useState(false);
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
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const sidebarCloseRef = useRef<HTMLButtonElement>(null);
  const pilhaTriggerRef = useRef<HTMLButtonElement>(null);
  const pilhaCloseRef = useRef<HTMLButtonElement>(null);
  const modalCloseRef = useRef<HTMLButtonElement>(null);
  const sentinelaRef = useRef<HTMLDivElement>(null);
  const ultimoFocoModalRef = useRef<HTMLElement | null>(null);
  const deepLinkResolvidoRef = useRef(false);
  const temMateriaisRef = useRef((cacheInicial?.length ?? 0) > 0);
  const filtroInteragidoRef = useRef(false);

  temMateriaisRef.current = materiais.length > 0;

  const anunciarStatus = useCallback((mensagem: string) => {
    setAnuncioStatus("");
    requestAnimationFrame(() => {
      setAnuncioStatus(mensagem);
    });
  }, []);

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

  // Carga pública imediata + revalidação silenciosa sobre cache
  useEffect(() => {
    let ativo = true;

    async function buscarAcervo() {
      const possuiCache = temMateriaisRef.current;
      if (!possuiCache) {
        setCarregando(true);
      }
      setErro(null);

      try {
        const lista = await listarBiblioteca(auth.currentUser);
        if (!ativo) return;
        setMateriais(lista);
      } catch (e) {
        if (!ativo) return;
        if (!temMateriaisRef.current) {
          setErro(
            e instanceof Error && e.message
              ? e.message
              : "Não foi possível carregar o acervo da CubeTeca.",
          );
        }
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

  const materiaisFiltrados = useMemo(() => {
    let base = materiais;

    if (visaoSidebar === "recentes") {
      const mapa = new Map(materiais.map((m) => [m.id, m]));
      base = recentesIds
        .map((id) => mapa.get(id))
        .filter((item): item is MaterialBiblioteca => Boolean(item));
    }

    return filtrarMateriais(base, {
      busca,
      categoria: categoriaAtiva,
      apenasFavoritos: visaoSidebar === "pilha",
      favoritos: pilhaSet,
      recentes: recentesIds,
      ordenacao:
        visaoSidebar === "recentes" && !busca.trim() ? "recentes" : ordenacao,
    });
  }, [
    materiais,
    visaoSidebar,
    busca,
    categoriaAtiva,
    pilhaSet,
    recentesIds,
    ordenacao,
  ]);

  const materiaisVisiveis = useMemo(
    () => materiaisFiltrados.slice(0, limiteVisivel),
    [materiaisFiltrados, limiteVisivel],
  );
  const restantesObras = Math.max(
    0,
    materiaisFiltrados.length - materiaisVisiveis.length,
  );

  useEffect(() => {
    setLimiteVisivel(LOTE_OBRAS);
  }, [visaoSidebar, categoriaAtiva, busca, ordenacao]);

  useEffect(() => {
    if (carregando || erro || restantesObras <= 0) return;
    const alvo = sentinelaRef.current;
    if (!alvo || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLimiteVisivel((atual) =>
            Math.min(materiaisFiltrados.length, atual + LOTE_OBRAS),
          );
        }
      },
      { rootMargin: "320px" },
    );

    observer.observe(alvo);
    return () => observer.disconnect();
  }, [carregando, erro, restantesObras, materiaisFiltrados.length]);

  const carregarMaisObras = useCallback(() => {
    setLimiteVisivel((atual) => {
      const proximo = Math.min(materiaisFiltrados.length, atual + LOTE_OBRAS);
      anunciarStatus(
        `Exibindo ${proximo} de ${materiaisFiltrados.length} obras.`,
      );
      return proximo;
    });
  }, [materiaisFiltrados.length, anunciarStatus]);

  const alternarPilha = useCallback(
    (id: string) => {
      const obra = materiais.find((m) => m.id === id);
      const titulo = obra?.titulo || "Obra";
      setPilhaIds((atuais) => {
        const existe = atuais.includes(id);
        const proximos = existe
          ? atuais.filter((item) => item !== id)
          : [id, ...atuais];
        salvarFavoritos(chaveUsuario, proximos);
        anunciarStatus(
          existe
            ? `${titulo} removido dos Favoritos.`
            : `${titulo} adicionado aos Favoritos.`,
        );
        return proximos;
      });
    },
    [chaveUsuario, materiais, anunciarStatus],
  );

  const alterarModo = useCallback((modo: ModoVisualizacao) => {
    setModoVisualizacao(modo);
    salvarModoVisualizacao(modo);
  }, []);

  const alternarTextoMaior = useCallback(() => {
    setTextoMaior((atual) => {
      const proximo = !atual;
      salvarTextoMaior(proximo);
      anunciarStatus(
        proximo ? "Modo texto maior ativado." : "Modo texto maior desativado.",
      );
      return proximo;
    });
  }, [anunciarStatus]);

  const selecionarVisao = useCallback((visao: VisaoSidebar) => {
    filtroInteragidoRef.current = true;
    setVisaoSidebar(visao);
    setCategoriaAtiva(null);
    setSidebarAberta(false);
  }, []);

  const selecionarCategoria = useCallback((categoria: string) => {
    filtroInteragidoRef.current = true;
    setVisaoSidebar("todos");
    setCategoriaAtiva((atual) => (atual === categoria ? null : categoria));
    setSidebarAberta(false);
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
      setSidebarAberta(false);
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

  const fecharSidebar = useCallback(() => {
    setSidebarAberta(false);
    requestAnimationFrame(() => menuBtnRef.current?.focus());
  }, []);

  const copiarTexto = useCallback(async (texto: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
        return true;
      }
    } catch {
      // Ignora bloqueio de clipboard.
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
    filtroInteragidoRef.current = true;
    setBusca("");
    setVisaoSidebar("todos");
    setCategoriaAtiva(null);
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

      if (sidebarAberta && event.key === "Escape") {
        event.preventDefault();
        fecharSidebar();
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
    sidebarAberta,
    fecharLeitor,
    fecharDrawerPilha,
    fecharSidebar,
    irParaAdjacente,
  ]);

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

  useEffect(() => {
    if (!sidebarAberta) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => sidebarCloseRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
    };
  }, [sidebarAberta]);

  const temFiltroAtivo =
    Boolean(busca.trim()) ||
    Boolean(categoriaAtiva) ||
    visaoSidebar !== "todos";

  const tituloPrateleira =
    visaoSidebar === "pilha"
      ? "Favoritos"
      : visaoSidebar === "recentes"
        ? "Vistos recentemente"
        : categoriaAtiva || "Acervo completo";

  const subtituloPrateleira =
    visaoSidebar === "pilha"
      ? "Livros favoritados para preparar suas aulas e consultas rápidas."
      : visaoSidebar === "recentes"
        ? "Retome os últimos livros abertos na CubeTeca."
        : categoriaAtiva
          ? "Obras catalogadas nesta área do acervo pedagógico."
          : "Livros de pedagogia, didática e neuroeducação prontos para ler ou baixar.";

  const prevPrateleiraRef = useRef<string>("");
  useEffect(() => {
    const chave = `${visaoSidebar}::${categoriaAtiva ?? ""}`;
    if (!prevPrateleiraRef.current) {
      prevPrateleiraRef.current = chave;
      return;
    }
    if (prevPrateleiraRef.current === chave || carregando || erro) return;
    prevPrateleiraRef.current = chave;
    anunciarStatus(
      `Exibindo ${materiaisFiltrados.length} ${materiaisFiltrados.length === 1 ? "obra" : "obras"} em ${tituloPrateleira}.`,
    );
  }, [
    visaoSidebar,
    categoriaAtiva,
    tituloPrateleira,
    materiaisFiltrados.length,
    carregando,
    erro,
    anunciarStatus,
  ]);

  const previewUrlModal = materialAberto
    ? criarUrlPreviewPdf(materialAberto.url_pdf)
    : null;
  const urlExternaModal = materialAberto
    ? urlExternaSegura(materialAberto.url_pdf)
    : null;
  const downloadUrlModal = materialAberto
    ? criarUrlDownloadPdf(materialAberto.url_pdf)
    : null;

  return (
    <div
      className={`ct-pagina ${textoMaior ? "is-large-text" : ""}`}
      data-performance={performanceMode}
    >
      <a href="#acervo-biblioteca" className="ct-skip-link">
        Pular para o acervo
      </a>

      <div
        className="ct-sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {anuncioStatus}
      </div>

      <PerlinNoiseBackground />

      <div
        className="ct-shell"
        aria-hidden={Boolean(materialAberto) || pilhaAberta || undefined}
      >
        <div
          className={`ct-sidebar-backdrop ${sidebarAberta ? "is-open" : ""}`}
          aria-hidden={!sidebarAberta}
          onClick={fecharSidebar}
        />

        {/* Sidebar Esquerda Clássica da CubeTeca */}
        <aside
          id="ct-sidebar-nav"
          className={`ct-sidebar ${sidebarAberta ? "is-open" : ""}`}
          role={sidebarAberta ? "dialog" : undefined}
          aria-modal={sidebarAberta || undefined}
          aria-label="Navegação da CubeTeca"
          tabIndex={sidebarAberta ? -1 : undefined}
          onKeyDown={
            sidebarAberta
              ? (e) => gerenciarFocusTrap(e, e.currentTarget)
              : undefined
          }
        >
          <div className="ct-sidebar__head">
            <a href="/" className="ct-brand" aria-label="EducaCube · CubeTeca">
              <img
                src="/logo-cubeteca.webp"
                alt=""
                width={34}
                height={35}
                className="ct-brand__logo"
                decoding="async"
              />
              <span className="ct-brand__stack">
                <span className="ct-brand__title">
                  <span className="ct-brand__cube-word">Cube</span>Teca
                </span>
                <span className="ct-brand__sub">EducaCube</span>
              </span>
            </a>

            <button
              ref={sidebarCloseRef}
              type="button"
              className="ct-icon-btn ct-sidebar__close"
              aria-label="Fechar menu"
              onClick={fecharSidebar}
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="ct-sidebar__scroll">
            <nav className="ct-sidebar__group" aria-label="Navegação">
              <span className="ct-sidebar__label">Navegação</span>

              <button
                type="button"
                className={`ct-side-item ${visaoSidebar === "todos" && categoriaAtiva === null ? "is-active" : ""}`}
                aria-current={
                  visaoSidebar === "todos" && categoriaAtiva === null
                    ? "page"
                    : undefined
                }
                onClick={() => selecionarVisao("todos")}
              >
                <span className="ct-side-item__lead">
                  <Layers size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span className="ct-side-item__text">Todos os livros</span>
                </span>
                <span className="ct-side-item__count">
                  {carregando ? "—" : materiais.length}
                </span>
              </button>

              <button
                type="button"
                className={`ct-side-item ${visaoSidebar === "pilha" ? "is-active" : ""}`}
                aria-current={visaoSidebar === "pilha" ? "page" : undefined}
                onClick={() => selecionarVisao("pilha")}
              >
                <span className="ct-side-item__lead">
                  <Heart size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span className="ct-side-item__text">Favoritos</span>
                </span>
                <span className="ct-side-item__count">
                  {pilhaMateriais.length}
                </span>
              </button>

              <button
                type="button"
                className={`ct-side-item ${visaoSidebar === "recentes" ? "is-active" : ""}`}
                aria-current={visaoSidebar === "recentes" ? "page" : undefined}
                onClick={() => selecionarVisao("recentes")}
              >
                <span className="ct-side-item__lead">
                  <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span className="ct-side-item__text">Vistos recentemente</span>
                </span>
                <span className="ct-side-item__count">
                  {recentesMateriais.length}
                </span>
              </button>
            </nav>

            {!carregando && !erro && categorias.length > 0 && (
              <div className="ct-sidebar__group">
                <span className="ct-sidebar__label">Áreas do Acervo</span>

                {categorias.map((cat) => {
                  const ativa =
                    visaoSidebar === "todos" && categoriaAtiva === cat.nome;

                  return (
                    <button
                      key={cat.nome}
                      type="button"
                      className={`ct-side-item ${ativa ? "is-active" : ""}`}
                      aria-current={ativa ? "page" : undefined}
                      onClick={() => selecionarCategoria(cat.nome)}
                    >
                      <span className="ct-side-item__lead">
                        <span className="ct-side-item__text">{cat.nome}</span>
                      </span>
                      <span className="ct-side-item__count">{cat.total}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {!carregando && !erro && recentesMateriais.length > 0 && (
              <div className="ct-sidebar__group">
                <span className="ct-sidebar__label">Vistos recentemente</span>

                {recentesMateriais.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ct-side-recent"
                    onClick={(e) => abrirLeitor(item, e.currentTarget)}
                  >
                    <BookOpen
                      size={14}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="ct-side-recent__icon"
                    />
                    <span className="ct-side-recent__title">
                      {item.titulo}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="ct-sidebar__foot">
            <div className="ct-sidebar__links">
              <a href="/" className="ct-nav-link">
                Início
              </a>
              <a href="/aura" className="ct-nav-link">
                AURA
              </a>
            </div>

            <button
              type="button"
              className="ct-btn ct-btn--ghost ct-btn--sm ct-btn--full ct-font-toggle"
              aria-pressed={textoMaior}
              onClick={alternarTextoMaior}
            >
              <Type size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Texto maior</span>
              <span className="ct-font-toggle__state" aria-hidden="true">
                {textoMaior ? "Ativo" : "Padrão"}
              </span>
            </button>

            {usuario ? (
              <div className="ct-account-row">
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
              </div>
            ) : (
              <a href="/login" className="ct-btn ct-btn--pill ct-btn--sm ct-btn--full">
                Entrar
              </a>
            )}
          </div>
        </aside>

        {/* Área Principal à Direita */}
        <div
          className="ct-workspace"
          aria-hidden={sidebarAberta || undefined}
        >
          <header className="ct-topbar">
            <div className="ct-topbar__mobile-brand">
              <button
                ref={menuBtnRef}
                type="button"
                className="ct-menu-btn"
                aria-label="Abrir navegação da CubeTeca"
                aria-expanded={sidebarAberta}
                aria-controls="ct-sidebar-nav"
                onClick={() => setSidebarAberta(true)}
              >
                <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>

              <a href="/" className="ct-brand ct-brand--mobile" aria-label="EducaCube · CubeTeca">
                <img
                  src="/logo-cubeteca.webp"
                  alt=""
                  width={26}
                  height={27}
                  className="ct-brand__logo ct-brand__logo--sm"
                  decoding="async"
                />
                <span className="ct-brand__title">
                  <span className="ct-brand__cube-word">Cube</span>Teca
                </span>
              </a>
            </div>

            <div className="ct-search">
              <Search
                size={16}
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

            <div className="ct-topbar__controls">
              <div
                className="ct-view-switch"
                data-view={modoVisualizacao}
                role="group"
                aria-label="Modo de visualização"
              >
                <span className="ct-view-switch__thumb" aria-hidden="true" />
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

              <button
                ref={pilhaTriggerRef}
                type="button"
                className="ct-btn ct-btn--glass ct-btn--sm"
                aria-expanded={pilhaAberta}
                aria-controls="ct-drawer-pilha"
                onClick={() => setPilhaAberta(true)}
              >
                <Heart
                  size={15}
                  strokeWidth={1.75}
                  fill={pilhaMateriais.length > 0 ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                <span>Favoritos</span>
                <span className="ct-badge-count">{pilhaMateriais.length}</span>
              </button>
            </div>
          </header>

          <main className="ct-main">
            <div className="ct-shelf-head">
              <div>
                <h1 className="ct-shelf-head__title">{tituloPrateleira}</h1>
                <p className="ct-shelf-head__sub">{subtituloPrateleira}</p>
              </div>

              <div className="ct-shelf-head__meta">
                <span className="ct-count-pill">
                  {carregando
                    ? "Carregando acervo..."
                    : temFiltroAtivo
                      ? `${materiaisFiltrados.length} de ${materiais.length} obras`
                      : `${materiais.length} ${materiais.length === 1 ? "obra" : "obras"}`}
                </span>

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

            {!carregando &&
              !erro &&
              !temFiltroAtivo &&
              recentesMateriais.length > 0 && (
                <section
                  className="ct-recents-strip"
                  aria-label="Livros vistos recentemente"
                >
                  <div className="ct-recents-strip__head">
                    <span className="ct-recents-strip__title">
                      <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Vistos recentemente</span>
                    </span>
                    <button
                      type="button"
                      className="ct-recents-strip__all"
                      onClick={() => selecionarVisao("recentes")}
                    >
                      Ver todos ({recentesMateriais.length})
                    </button>
                  </div>

                  <div className="ct-recents-strip__list">
                    {recentesMateriais.slice(0, 4).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="ct-recent-card"
                        onClick={(e) => abrirLeitor(item, e.currentTarget)}
                      >
                        <span className="ct-recent-card__cat">
                          {item.categoria || "Geral"}
                        </span>
                        <span className="ct-recent-card__title">
                          {item.titulo}
                        </span>
                        <span className="ct-recent-card__author">
                          {item.autor || "Acervo EducaCube"}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

            <section
              id="acervo-biblioteca"
              tabIndex={-1}
              aria-label="Acervo da CubeTeca"
              aria-busy={carregando}
            >
              {carregando ? (
                <>
                  <span className="ct-sr-only">
                    Carregando acervo da CubeTeca...
                  </span>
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
                      : visaoSidebar === "pilha" && !busca.trim()
                        ? "Você ainda não favoritou nenhum livro"
                        : visaoSidebar === "recentes" && !busca.trim()
                          ? "Nenhum livro visto recentemente"
                          : "Nenhuma obra corresponde a esta consulta"}
                  </h2>
                  <p className="ct-state__desc">
                    {materiais.length === 0
                      ? "Ainda não há obras publicadas na CubeTeca."
                      : visaoSidebar === "pilha" && !busca.trim()
                        ? "Clique no coração de qualquer livro para salvá-lo em Favoritos."
                        : visaoSidebar === "recentes" && !busca.trim()
                          ? "Os livros que você abrir no leitor aparecerão automaticamente aqui."
                          : "Ajuste os termos de pesquisa ou volte para o acervo completo."}
                  </p>
                  {temFiltroAtivo && (
                    <button
                      type="button"
                      className="ct-btn ct-btn--pill"
                      onClick={limparFiltros}
                    >
                      Ver todo o acervo
                    </button>
                  )}
                </div>
              ) : modoVisualizacao === "estante" ? (
                <>
                  <div
                    key={`${visaoSidebar}-${categoriaAtiva ?? "all"}-${modoVisualizacao}`}
                    className="ct-shelf"
                  >
                    {materiaisVisiveis.map((material, idx) => {
                      const codigo = `CT-${String(idx + 1).padStart(2, "0")}`;
                      const naPilha = pilhaSet.has(material.id);
                      const downloadUrl = criarUrlDownloadPdf(material.url_pdf);

                      return (
                        <article
                          key={material.id}
                          className="ct-book"
                          style={
                            { "--i": Math.min(idx, 10) } as CSSProperties
                          }
                        >
                          <button
                            type="button"
                            className="ct-book__cover-btn"
                            aria-label={`Ler ${material.titulo}`}
                            onClick={(e) =>
                              abrirLeitor(material, e.currentTarget)
                            }
                          >
                            <CapaLivro
                              material={material}
                              codigo={codigo}
                              prioritaria={idx < 4}
                              reduzirMovimento={
                                reduzirMovimento ||
                                performanceMode === "minimal"
                              }
                            />
                          </button>

                          <div className="ct-book__meta">
                            <span className="ct-book__cat">
                              {material.categoria || "Geral"}
                            </span>

                            <h2 className="ct-book__title">
                              <RealceTexto
                                texto={material.titulo}
                                busca={busca}
                              />
                            </h2>

                            <p className="ct-book__author">
                              <RealceTexto
                                texto={material.autor || "Acervo EducaCube"}
                                busca={busca}
                              />
                            </p>

                            <p className="ct-book__synopsis">
                              <RealceTexto
                                texto={material.descricao}
                                busca={busca}
                              />
                            </p>
                          </div>

                          <div className="ct-book__actions">
                            <button
                              type="button"
                              className="ct-btn ct-btn--pill ct-btn--sm ct-book__ler"
                              onClick={(e) =>
                                abrirLeitor(material, e.currentTarget)
                              }
                            >
                              Ler
                            </button>

                            {downloadUrl && (
                              <a
                                href={downloadUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                download
                                className="ct-btn ct-btn--glass ct-btn--sm ct-book__baixar"
                                aria-label={`Baixar PDF de ${material.titulo}`}
                              >
                                <Download
                                  size={15}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Baixar</span>
                              </a>
                            )}

                            <button
                              type="button"
                              className="ct-icon-btn ct-fav-btn"
                              aria-pressed={naPilha}
                              aria-label={
                                naPilha
                                  ? `Remover ${material.titulo} dos Favoritos`
                                  : `Favoritar ${material.titulo}`
                              }
                              title={
                                naPilha ? "Remover dos Favoritos" : "Favoritar"
                              }
                              onClick={() => alternarPilha(material.id)}
                            >
                              <Heart
                                size={16}
                                strokeWidth={1.75}
                                fill={naPilha ? "currentColor" : "none"}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {restantesObras > 0 && (
                    <div ref={sentinelaRef} className="ct-load-more">
                      <button
                        type="button"
                        className="ct-btn ct-btn--glass"
                        onClick={carregarMaisObras}
                      >
                        Carregar mais obras ({restantesObras}{" "}
                        {restantesObras === 1 ? "restante" : "restantes"})
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <ol
                    key={`${visaoSidebar}-${categoriaAtiva ?? "all"}-${modoVisualizacao}`}
                    className="ct-ledger"
                    aria-label="Fichário catalográfico"
                  >
                    {materiaisVisiveis.map((material, idx) => {
                      const codigo = String(idx + 1).padStart(2, "0");
                      const naPilha = pilhaSet.has(material.id);
                      const downloadUrl = criarUrlDownloadPdf(material.url_pdf);

                      return (
                        <li
                          key={material.id}
                          className="ct-ledger-row"
                          style={
                            { "--i": Math.min(idx, 10) } as CSSProperties
                          }
                        >
                          <span className="ct-ledger-row__num">{codigo}</span>

                          <div
                            className="ct-ledger-row__thumb"
                            aria-hidden="true"
                          >
                            <CapaLivro
                              material={material}
                              interativo={false}
                              prioritaria={idx < 4}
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
                              <RealceTexto
                                texto={material.titulo}
                                busca={busca}
                              />
                            </h2>

                            <p className="ct-ledger-row__desc">
                              <RealceTexto
                                texto={material.descricao}
                                busca={busca}
                              />
                            </p>
                          </div>

                          <div className="ct-ledger-row__actions">
                            <button
                              type="button"
                              className="ct-btn ct-btn--pill ct-btn--sm"
                              onClick={(e) =>
                                abrirLeitor(material, e.currentTarget)
                              }
                            >
                              Ler
                            </button>

                            {downloadUrl && (
                              <a
                                href={downloadUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                download
                                className="ct-btn ct-btn--glass ct-btn--sm"
                                aria-label={`Baixar PDF de ${material.titulo}`}
                              >
                                <Download
                                  size={15}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Baixar</span>
                              </a>
                            )}

                            <button
                              type="button"
                              className="ct-icon-btn ct-fav-btn"
                              aria-pressed={naPilha}
                              aria-label={
                                naPilha
                                  ? `Remover ${material.titulo} dos Favoritos`
                                  : `Favoritar ${material.titulo}`
                              }
                              title={
                                naPilha ? "Remover dos Favoritos" : "Favoritar"
                              }
                              onClick={() => alternarPilha(material.id)}
                            >
                              <Heart
                                size={16}
                                strokeWidth={1.75}
                                fill={naPilha ? "currentColor" : "none"}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {restantesObras > 0 && (
                    <div ref={sentinelaRef} className="ct-load-more">
                      <button
                        type="button"
                        className="ct-btn ct-btn--glass"
                        onClick={carregarMaisObras}
                      >
                        Carregar mais obras ({restantesObras}{" "}
                        {restantesObras === 1 ? "restante" : "restantes"})
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </main>
        </div>
      </div>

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
        tabIndex={-1}
        className={`ct-drawer ${pilhaAberta ? "is-open" : ""}`}
        onKeyDown={(e) => {
          if (pilhaAberta) {
            gerenciarFocusTrap(e, e.currentTarget);
          }
        }}
      >
        <div className="ct-drawer__head">
          <div>
            <h2 id={drawerTitleId} className="ct-drawer__title">
              Favoritos e Recentes
            </h2>
            <p className="ct-drawer__sub">
              Seus livros favoritados e leituras recentes na CubeTeca.
            </p>
          </div>

          <button
            ref={pilhaCloseRef}
            type="button"
            className="ct-icon-btn"
            aria-label="Fechar Favoritos"
            onClick={fecharDrawerPilha}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="ct-drawer__body">
          <section aria-label="Livros favoritados">
            <div className="ct-drawer__section-head">
              <span className="ct-kicker">Favoritos</span>
              <span className="ct-mono">{pilhaMateriais.length}</span>
            </div>

            {pilhaMateriais.length === 0 ? (
              <p className="ct-state__desc">
                Favorite livros clicando no ícone de coração para acessá-los
                rapidamente ou copiar sua lista de referências.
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
            <section aria-label="Vistos recentemente">
              <div className="ct-drawer__section-head">
                <span className="ct-kicker">Vistos recentemente</span>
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

      {/* Visualizador Nativo na Página (Sala de Leitura Modal) */}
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
            tabIndex={-1}
            onKeyDown={(e) => gerenciarFocusTrap(e, e.currentTarget)}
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

                {downloadUrlModal && (
                  <a
                    href={downloadUrlModal}
                    target="_blank"
                    rel="noreferrer noopener"
                    download
                    className="ct-btn ct-btn--pill ct-btn--sm"
                  >
                    <Download
                      size={14}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Baixar PDF</span>
                  </a>
                )}

                {urlExternaModal && (
                  <a
                    href={urlExternaModal}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="ct-btn ct-btn--glass ct-btn--sm"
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
                  type="button"
                  className="ct-btn ct-btn--glass ct-btn--sm"
                  onClick={() => void copiarLinkObra(materialAberto.id)}
                >
                  {idCopiado === materialAberto.id ? (
                    <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {idCopiado === materialAberto.id ? "Copiado" : "Copiar link"}
                  </span>
                </button>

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
                      className="ct-btn ct-btn--glass ct-fav-btn"
                      aria-pressed={pilhaSet.has(materialAberto.id)}
                      onClick={() => alternarPilha(materialAberto.id)}
                    >
                      <Heart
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
                          ? "Remover dos Favoritos"
                          : "Favoritar livro"}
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

                    {downloadUrlModal && (
                      <a
                        href={downloadUrlModal}
                        target="_blank"
                        rel="noreferrer noopener"
                        download
                        className="ct-btn ct-btn--pill"
                      >
                        <Download
                          size={15}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>Baixar PDF</span>
                      </a>
                    )}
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
