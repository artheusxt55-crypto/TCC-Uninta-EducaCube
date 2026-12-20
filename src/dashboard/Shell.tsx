import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { LogOut, Menu, Sparkles, X, type LucideIcon } from "lucide-react";
import { auth } from "../lib/firebase";
import { limparConversasLocaisAura } from "../lib/aura-storage";
import { type Papel } from "../lib/plataforma";
import RibbonFieldCanvas from "./RibbonFieldCanvas";
import "./dashboard.css";

export type ItemMenu = {
  to: string;
  rotulo: string;
  icone: LucideIcon;
  fim?: boolean;
  badge?: number;
  badgeAlerta?: boolean;
};

type Props = {
  papel: Papel;
  itens: ItemMenu[];
  nome: string;
  email: string;
  foto?: string | null;
};

/* Casca dos dashboards: menu lateral no desktop, gaveta no mobile, conteúdo via <Outlet />. */
const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("pt-BR", { granularity: "grapheme" })
    : null;

function inicialDoUsuario(texto: string): string {
  const limpo = texto.trim();
  if (!limpo) return "?";
  const primeiro = segmenter
    ? (segmenter.segment(limpo)[Symbol.iterator]().next().value?.segment ?? limpo.charAt(0))
    : Array.from(limpo)[0] ?? limpo.charAt(0);
  return primeiro.toLocaleUpperCase("pt-BR");
}

export default function Shell({ papel, itens, nome, email, foto }: Props) {
  const [aberto, setAberto] = useState(false);
  const { pathname } = useLocation();
  const botaoMenu = useRef<HTMLButtonElement>(null);
  const primeiroLink = useRef<HTMLAnchorElement>(null);
  const conteudo = useRef<HTMLElement>(null);
  const primeiraRota = useRef(true);

  // Trocar de página fecha a gaveta e leva o foco ao conteúdo (leitor de tela anuncia a nova página).
  useEffect(() => {
    setAberto(false);
    if (primeiraRota.current) {
      primeiraRota.current = false;
      return;
    }
    conteudo.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    if (!aberto) return;
    primeiroLink.current?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botaoMenu.current?.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  const perfilRota = papel === "professor" ? "/app/dashboard/professor/perfil" : "/app/dashboard/aluno/perfil";

  return (
    <div className={`edc-app edc-app-aluno edc-app-${papel}`}>
      <RibbonFieldCanvas variante={papel} />

      <a className="edc-pular" href="#conteudo">
        Pular para o conteúdo
      </a>

      <header className="edc-topbar-aluno">
        <div className="edc-topbar-inner">
          <a className="edc-marca" href="/" aria-label="EducaCube — página inicial">
            <img src="/logo-cubeteca.webp" alt="" className="edc-logo-img" width={32} height={33} />
            <span className="edc-marca-texto">
              Educa<span className="edc-marca-acento">Cube</span>
            </span>
            {papel === "professor" ? <span className="edc-selo-docente">Docente</span> : null}
          </a>

          <div className="edc-dock-acoes">
            <Link className="edc-dock-aura" to="/aura">
              <Sparkles aria-hidden="true" size={14} />
              <span>AURA</span>
            </Link>
            <Link className="edc-dock-conta" to={perfilRota} title={email || nome || "Perfil"}>
              {foto ? (
                <img src={foto} alt={nome || email || "Foto da conta"} className="edc-avatar-img" referrerPolicy="no-referrer" />
              ) : (
                <span className="edc-avatar" aria-hidden="true">
                  {inicialDoUsuario(nome || email || "?")}
                </span>
              )}
            </Link>
            <button
              type="button"
              className="edc-icone-btn edc-dock-sair"
              aria-label="Sair da conta"
              title="Sair"
              onClick={() => {
                limparConversasLocaisAura();
                void auth.signOut();
              }}
            >
              <LogOut aria-hidden="true" size={15} />
            </button>
            <button
              ref={botaoMenu}
              type="button"
              className="edc-icone-btn edc-dock-menu-btn"
              aria-label="Abrir menu"
              aria-expanded={aberto}
              aria-controls="edc-menu-aluno"
              onClick={() => setAberto(true)}
            >
              <Menu aria-hidden="true" size={19} />
            </button>
          </div>
        </div>
      </header>

      {aberto ? (
        <>
          <button type="button" className="edc-cortina" aria-label="Fechar menu" onClick={() => setAberto(false)} />
          <aside id="edc-menu-aluno" className="edc-gaveta-aluno" aria-label="Menu móvel">
            <div className="edc-lateral-topo">
              <span className="edc-marca">
                <img src="/logo-cubeteca.webp" alt="" className="edc-logo-img" width={28} height={29} />
                <span className="edc-marca-texto">
                  Educa<span className="edc-marca-acento">Cube</span>
                </span>
              </span>
              <button type="button" className="edc-icone-btn" aria-label="Fechar menu" onClick={() => setAberto(false)}>
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <nav className="edc-nav" aria-label="Seções do painel">
              {itens.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.fim}
                  className={({ isActive }) => `edc-nav-link${isActive ? " edc-nav-ativo" : ""}`}
                >
                  <item.icone aria-hidden="true" size={17} />
                  {item.rotulo}
                </NavLink>
              ))}
              <Link className="edc-nav-link edc-nav-aura" to="/aura">
                <Sparkles aria-hidden="true" size={17} />
                Conversar com a AURA
              </Link>
            </nav>
            <div className="edc-lateral-rodape">
              <div className="edc-usuario">
                {foto ? (
                  <img src={foto} alt="" className="edc-avatar-img" referrerPolicy="no-referrer" />
                ) : (
                  <span className="edc-avatar" aria-hidden="true">
                    {inicialDoUsuario(nome || email || "?")}
                  </span>
                )}
                <span className="edc-usuario-texto">
                  <strong>{nome || "Sem nome"}</strong>
                  <small>{email}</small>
                </span>
              </div>
              <button
                type="button"
                className="edc-btn edc-btn-secundario edc-btn-bloco"
                onClick={() => {
                  limparConversasLocaisAura();
                  void auth.signOut();
                }}
              >
                <LogOut aria-hidden="true" size={15} /> Sair
              </button>
            </div>
          </aside>
        </>
      ) : null}

      <main id="conteudo" ref={conteudo} tabIndex={-1} className="edc-conteudo">
        <nav aria-label="Navegação do painel" className="edc-index-nav">
          {itens.map((item, i) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.fim}
              ref={i === 0 ? primeiroLink : undefined}
              className={({ isActive }) => `edc-index-link${isActive ? " edc-index-ativo" : ""}`}
            >
              <span className="edc-index-num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{item.rotulo}</span>
              {item.badge && item.badge > 0 ? (
                <span
                  className={`edc-index-badge${item.badgeAlerta ? " edc-index-badge-alerta" : ""}`}
                  aria-label={`${item.badge} pendências`}
                >
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <Outlet />
      </main>
    </div>
  );
}
