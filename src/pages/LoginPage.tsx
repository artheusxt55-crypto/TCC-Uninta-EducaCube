import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import type { User } from "firebase/auth";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";

import { SilkBackground } from "../components/login/SilkBackground";
import { usePerformanceMode } from "../hooks/usePerformanceMode";
import { limparConversasLocaisAura } from "../lib/aura-storage";
import { auth, firebaseConfigurado, googleProvider } from "../lib/firebase";
import {
  ErroPlataforma,
  enviarVerificacao,
  nomeDoPapel,
  rotaDoPapel,
  vincularPapel,
} from "../lib/plataforma";

import "../styles/login.css";

type ModoAutenticacao = "login" | "cadastro";
type TipoUsuario = "aluno" | "professor";

const EMAIL_SALVO_KEY = "educacube_saved_email";

function obterMensagemErroFirebase(error: unknown): string {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : "";

  switch (code) {
    case "auth/invalid-email":
      return "Digite um endereço de e-mail válido.";

    case "auth/user-not-found":
      return "Não encontramos uma conta com esse e-mail.";

    case "auth/wrong-password":
      return "A senha informada está incorreta.";

    case "auth/invalid-credential":
      return "E-mail ou senha incorretos.";

    case "auth/email-already-in-use":
      return "Este e-mail já possui uma conta.";

    case "auth/weak-password":
      return "A senha precisa ter pelo menos 6 caracteres.";

    case "auth/popup-closed-by-user":
      return "A janela do Google foi fechada.";

    case "auth/popup-blocked":
      return "O navegador bloqueou a janela de login do Google.";

    case "auth/account-exists-with-different-credential":
      return "Este e-mail já está associado a outro método de acesso.";

    case "auth/too-many-requests":
      return "Muitas tentativas. Aguarde alguns instantes e tente novamente.";

    case "auth/network-request-failed":
      return "Não foi possível conectar ao servidor. Verifique sua internet.";

    case "auth/operation-not-allowed":
      return "Este método de login ainda não está disponível.";

    case "auth/user-disabled":
      return "Esta conta foi desativada.";

    default:
      return "Não foi possível concluir o acesso. Tente novamente.";
  }
}

async function registrarAcessoApi(user: User) {
  try {
    const token = await user.getIdToken();

    await fetch("/api/registrar-acesso", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Registro de telemetria de acesso não deve bloquear o login.
  }
}

/* Exige e-mail verificado e valida/define o papel no servidor (Neon). Se a conta for do outro papel,
   encerra a sessão e avisa: nenhuma área abre. */
async function vincularPerfil(user: User, tipo: TipoUsuario) {
  await user.reload().catch(() => undefined);

  if (!user.emailVerified) {
    throw new ErroPerfil(
      "Confirme seu e-mail para entrar. Enviamos um link de confirmação quando a conta foi criada.",
      true,
    );
  }

  try {
    return await vincularPapel(user, tipo);
  } catch (erro) {
    if (erro instanceof ErroPlataforma && erro.codigo === "EMAIL_NOT_VERIFIED") {
      throw new ErroPerfil(erro.message, true);
    }

    limparConversasLocaisAura();
    await auth.signOut().catch(() => undefined);

    if (
      erro instanceof ErroPlataforma &&
      erro.codigo === "ROLE_MISMATCH" &&
      erro.papelReal
    ) {
      throw new ErroPerfil(
        `Esta conta é de ${nomeDoPapel(erro.papelReal)}. Selecione "${nomeDoPapel(erro.papelReal)}" para entrar.`,
      );
    }

    throw new ErroPerfil(
      erro instanceof ErroPlataforma
        ? erro.message
        : "Não foi possível validar o perfil da conta.",
    );
  }
}

class ErroPerfil extends Error {
  precisaVerificar: boolean;

  constructor(mensagem: string, precisaVerificar = false) {
    super(mensagem);
    this.precisaVerificar = precisaVerificar;
  }
}

const mensagemDeErro = (erro: unknown) =>
  erro instanceof ErroPerfil || erro instanceof ErroPlataforma
    ? erro.message
    : obterMensagemErroFirebase(erro);

export default function LoginPage() {
  const navigate = useNavigate();
  const performanceMode = usePerformanceMode();
  const cardHeadingId = useId();

  const [modo, setModo] = useState<ModoAutenticacao>("login");
  const [tipoUsuario, setTipoUsuario] = useState<TipoUsuario>("aluno");

  const [emailInput, setEmailInput] = useState("");
  const [senhaInput, setSenhaInput] = useState("");
  const [confirmarSenhaInput, setConfirmarSenhaInput] = useState("");
  const [nomeInput, setNomeInput] = useState("");

  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);

  const [lembrarLogin, setLembrarLogin] = useState(false);
  const [carregandoAuth, setCarregandoAuth] = useState(false);

  const [mensagemErro, setMensagemErro] = useState("");
  const [podeReenviar, setPodeReenviar] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState("");

  useEffect(() => {
    const emailSalvo = window.localStorage.getItem(EMAIL_SALVO_KEY);

    if (emailSalvo) {
      setEmailInput(emailSalvo);
      setLembrarLogin(true);
    }
  }, []);

  function limparMensagens() {
    setMensagemErro("");
    setMensagemSucesso("");
    setPodeReenviar(false);
  }

  function tratarErro(erro: unknown) {
    setMensagemErro(mensagemDeErro(erro));
    setPodeReenviar(erro instanceof ErroPerfil && erro.precisaVerificar);
  }

  async function handleReenviarVerificacao() {
    limparMensagens();

    if (!firebaseConfigurado) {
      setMensagemErro(
        "Autenticação Firebase não configurada neste ambiente local (.env).",
      );
      return;
    }

    const user = auth.currentUser;

    if (!user) {
      setMensagemErro(
        "Entre com seu e-mail e senha para reenviar a confirmação.",
      );
      return;
    }

    setCarregandoAuth(true);

    try {
      await enviarVerificacao(user, tipoUsuario);
      setMensagemSucesso(
        "Enviamos um novo link de confirmação. Confira também a caixa de spam.",
      );
    } catch (erro) {
      tratarErro(erro);
    } finally {
      setCarregandoAuth(false);
    }
  }

  function trocarModo(novoModo: ModoAutenticacao) {
    limparMensagens();
    setModo(novoModo);
  }

  async function finalizarLogin(user: User) {
    const papel = await vincularPerfil(user, tipoUsuario);
    await registrarAcessoApi(user);

    if (lembrarLogin) {
      window.localStorage.setItem(EMAIL_SALVO_KEY, emailInput.trim());
    } else {
      window.localStorage.removeItem(EMAIL_SALVO_KEY);
    }

    navigate(rotaDoPapel(papel), { replace: true });
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    limparMensagens();

    if (!firebaseConfigurado) {
      setMensagemErro(
        "Autenticação Firebase não configurada neste ambiente local (.env).",
      );
      return;
    }

    const email = emailInput.trim();

    if (!email || !senhaInput) {
      setMensagemErro("Preencha seu e-mail e sua senha para continuar.");
      return;
    }

    setCarregandoAuth(true);

    try {
      const resultado = await signInWithEmailAndPassword(
        auth,
        email,
        senhaInput,
      );

      await finalizarLogin(resultado.user);
    } catch (error) {
      tratarErro(error);
    } finally {
      setCarregandoAuth(false);
    }
  }

  async function handleCadastro(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    limparMensagens();

    if (!firebaseConfigurado) {
      setMensagemErro(
        "Autenticação Firebase não configurada neste ambiente local (.env).",
      );
      return;
    }

    const nome = nomeInput.trim();
    const email = emailInput.trim();

    if (!nome || !email || !senhaInput || !confirmarSenhaInput) {
      setMensagemErro("Preencha todos os campos para criar sua conta.");
      return;
    }

    if (senhaInput.length < 6) {
      setMensagemErro("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }

    if (senhaInput !== confirmarSenhaInput) {
      setMensagemErro("As senhas não coincidem.");
      return;
    }

    setCarregandoAuth(true);

    try {
      const resultado = await createUserWithEmailAndPassword(
        auth,
        email,
        senhaInput,
      );

      await updateProfile(resultado.user, {
        displayName: nome,
      });

      // O servidor registra o papel escolhido e envia o e-mail de confirmação.
      // A conta só entra na plataforma depois de confirmar o e-mail.
      try {
        await enviarVerificacao(resultado.user, tipoUsuario);
      } catch (erro) {
        setModo("login");
        setMensagemErro(
          `Conta criada, mas não foi possível enviar o e-mail de confirmação. ${mensagemDeErro(erro)}`,
        );
        setPodeReenviar(true);
        return;
      }

      limparConversasLocaisAura();
      await auth.signOut();

      setModo("login");
      setSenhaInput("");
      setConfirmarSenhaInput("");
      setMensagemSucesso(
        `Enviamos um link de confirmação para ${email}. Confirme o e-mail e depois entre. Confira também a caixa de spam.`,
      );
    } catch (error) {
      tratarErro(error);
    } finally {
      setCarregandoAuth(false);
    }
  }

  async function handleGoogleLogin() {
    limparMensagens();

    if (!firebaseConfigurado) {
      setMensagemErro(
        "Autenticação Firebase não configurada neste ambiente local (.env).",
      );
      return;
    }

    setCarregandoAuth(true);

    try {
      const resultado = await signInWithPopup(auth, googleProvider);
      const papel = await vincularPerfil(resultado.user, tipoUsuario);

      await registrarAcessoApi(resultado.user);

      navigate(rotaDoPapel(papel), { replace: true });
    } catch (error) {
      tratarErro(error);
    } finally {
      setCarregandoAuth(false);
    }
  }

  async function handleEsqueciSenha() {
    limparMensagens();

    if (!firebaseConfigurado) {
      setMensagemErro(
        "Autenticação Firebase não configurada neste ambiente local (.env).",
      );
      return;
    }

    const email = emailInput.trim();

    if (!email) {
      setMensagemErro(
        "Digite seu e-mail para receber o link de redefinição.",
      );
      return;
    }

    setCarregandoAuth(true);

    try {
      await sendPasswordResetEmail(auth, email);

      setMensagemSucesso("Enviamos um link para redefinir sua senha.");
    } catch (error) {
      tratarErro(error);
    } finally {
      setCarregandoAuth(false);
    }
  }

  const estaNoCadastro = modo === "cadastro";
  const ehProfessor = tipoUsuario === "professor";

  return (
    <main className="lg-page" data-performance={performanceMode}>
      <SilkBackground />
      <div className="lg-vignette" aria-hidden="true" />

      <div className="lg-shell">
        {/* Esquerda — Palco Editorial EducaCube */}
        <section className="lg-stage" aria-label="Apresentação do EducaCube">
          <header className="lg-topbar">
            <a href="/" className="lg-brand" aria-label="EducaCube — Ir para o início">
              <img
                src="/logo-cubeteca.webp"
                alt=""
                width={34}
                height={35}
                className="lg-brand__logo"
                decoding="async"
              />
              <span className="lg-brand__wordmark">
                Educa<span className="lg-brand__cube">Cube</span>
              </span>
            </a>

            <a href="/" className="lg-back-link">
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Voltar ao início</span>
            </a>
          </header>

          <div className="lg-stage__body">
            <div key={tipoUsuario} className="lg-stage__copy">
              <p className="lg-stage__kicker">
                {ehProfessor ? "Área do Professor" : "Área do Aluno"}
              </p>

              <h1 className="lg-stage__headline">
                {ehProfessor
                  ? "Menos burocracia. Mais tempo para ensinar."
                  : "Seu ritmo de estudo, em um só lugar."}
              </h1>

              <p className="lg-stage__sub">
                {ehProfessor
                  ? "Organize turmas, acompanhe entregas e prepare provas e planos de aula com apoio da AURA e da CubeTeca."
                  : "Consulte materiais das suas turmas, organize entregas e aprofunde cada tema com a AURA e a CubeTeca."}
              </p>
            </div>
          </div>

          <footer className="lg-pillars" aria-label="Pilares da plataforma">
            <div className="lg-pillar">
              <span className="lg-pillar__name">AURA</span>
              <p className="lg-pillar__desc">
                Assistente pedagógica conectada à sua rotina acadêmica.
              </p>
            </div>

            <div className="lg-pillar">
              <span className="lg-pillar__name">CubeTeca</span>
              <p className="lg-pillar__desc">
                Acervo curado de pedagogia, didática e neuroeducação.
              </p>
            </div>

            <div className="lg-pillar">
              <span className="lg-pillar__name">Turmas</span>
              <p className="lg-pillar__desc">
                Atividades, prazos e devolutivas reunidos sem ruído.
              </p>
            </div>
          </footer>
        </section>

        {/* Direita — Cartão de Acesso Obsidian Glass */}
        <section className="lg-auth-wrap" aria-labelledby={cardHeadingId}>
          <div className="lg-card">
            <div className="lg-card__head">
              <h2 id={cardHeadingId} className="lg-card__title">
                {estaNoCadastro
                  ? `Criar conta de ${ehProfessor ? "Professor" : "Aluno"}`
                  : `Entrar como ${ehProfessor ? "Professor" : "Aluno"}`}
              </h2>
              <p className="lg-card__sub">
                {estaNoCadastro
                  ? "Cadastre seus dados para confirmar seu e-mail e acessar a plataforma."
                  : "Selecione seu perfil e acesse sua área no EducaCube."}
              </p>
            </div>

            {/* Segmented Control estilo Apple (Aluno <-> Professor) */}
            <div
              className="lg-role-switch"
              data-role={tipoUsuario}
              role="group"
              aria-label="Selecione seu perfil"
            >
              <span className="lg-role-switch__thumb" aria-hidden="true" />

              <button
                type="button"
                className="lg-role-btn"
                aria-pressed={tipoUsuario === "aluno"}
                disabled={carregandoAuth}
                onClick={() => setTipoUsuario("aluno")}
              >
                <GraduationCap size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Aluno</span>
              </button>

              <button
                type="button"
                className="lg-role-btn"
                aria-pressed={tipoUsuario === "professor"}
                disabled={carregandoAuth}
                onClick={() => setTipoUsuario("professor")}
              >
                <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Professor</span>
              </button>
            </div>

            {/* Abas limpas Entrar / Criar conta */}
            <div className="lg-mode-tabs" role="tablist" aria-label="Modo de acesso">
              <button
                type="button"
                role="tab"
                aria-selected={!estaNoCadastro}
                className={`lg-mode-tab ${!estaNoCadastro ? "is-active" : ""}`}
                disabled={carregandoAuth}
                onClick={() => trocarModo("login")}
              >
                Entrar
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={estaNoCadastro}
                className={`lg-mode-tab ${estaNoCadastro ? "is-active" : ""}`}
                disabled={carregandoAuth}
                onClick={() => trocarModo("cadastro")}
              >
                Criar conta
              </button>
            </div>

            {!firebaseConfigurado && !mensagemErro && (
              <div className="lg-message lg-message--error" role="alert">
                Autenticação Firebase não configurada neste ambiente local (.env).
              </div>
            )}

            {mensagemErro && (
              <div className="lg-message lg-message--error" role="alert">
                <p>{mensagemErro}</p>
                {podeReenviar && (
                  <button
                    type="button"
                    className="lg-inline-link"
                    onClick={() => void handleReenviarVerificacao()}
                    disabled={carregandoAuth}
                  >
                    Reenviar e-mail de confirmação
                  </button>
                )}
              </div>
            )}

            {mensagemSucesso && (
              <div className="lg-message lg-message--success" role="status">
                <p>{mensagemSucesso}</p>
              </div>
            )}

            <form
              className="lg-form"
              onSubmit={estaNoCadastro ? handleCadastro : handleLogin}
            >
              {estaNoCadastro && (
                <label className="lg-field">
                  <span className="lg-label">Nome completo</span>
                  <div className="lg-input-wrap">
                    <UserRound
                      size={17}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="lg-input-icon"
                    />
                    <input
                      type="text"
                      value={nomeInput}
                      onChange={(event) => setNomeInput(event.target.value)}
                      placeholder="Seu nome"
                      autoComplete="name"
                      disabled={carregandoAuth}
                    />
                  </div>
                </label>
              )}

              <label className="lg-field">
                <span className="lg-label">E-mail</span>
                <div className="lg-input-wrap">
                  <Mail
                    size={17}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="lg-input-icon"
                  />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(event) => setEmailInput(event.target.value)}
                    placeholder="seu@email.com"
                    autoComplete="email"
                    disabled={carregandoAuth}
                  />
                </div>
              </label>

              <label className="lg-field">
                <span className="lg-label">Senha</span>
                <div className="lg-input-wrap">
                  <LockKeyhole
                    size={17}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="lg-input-icon"
                  />
                  <input
                    type={mostrarSenha ? "text" : "password"}
                    value={senhaInput}
                    onChange={(event) => setSenhaInput(event.target.value)}
                    placeholder="Digite sua senha"
                    autoComplete={
                      estaNoCadastro ? "new-password" : "current-password"
                    }
                    disabled={carregandoAuth}
                  />
                  <button
                    type="button"
                    className="lg-password-toggle"
                    onClick={() => setMostrarSenha((valor) => !valor)}
                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                    disabled={carregandoAuth}
                  >
                    {mostrarSenha ? (
                      <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Eye size={17} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              {estaNoCadastro && (
                <label className="lg-field">
                  <span className="lg-label">Confirmar senha</span>
                  <div className="lg-input-wrap">
                    <LockKeyhole
                      size={17}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="lg-input-icon"
                    />
                    <input
                      type={mostrarConfirmacao ? "text" : "password"}
                      value={confirmarSenhaInput}
                      onChange={(event) =>
                        setConfirmarSenhaInput(event.target.value)
                      }
                      placeholder="Digite a senha novamente"
                      autoComplete="new-password"
                      disabled={carregandoAuth}
                    />
                    <button
                      type="button"
                      className="lg-password-toggle"
                      onClick={() => setMostrarConfirmacao((valor) => !valor)}
                      aria-label={
                        mostrarConfirmacao
                          ? "Ocultar confirmação"
                          : "Mostrar confirmação"
                      }
                      disabled={carregandoAuth}
                    >
                      {mostrarConfirmacao ? (
                        <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Eye size={17} strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>
              )}

              {!estaNoCadastro && (
                <div className="lg-options">
                  <label className="lg-remember">
                    <input
                      type="checkbox"
                      checked={lembrarLogin}
                      onChange={(event) => setLembrarLogin(event.target.checked)}
                      disabled={carregandoAuth}
                    />
                    <span>Lembrar de mim</span>
                  </label>

                  <button
                    type="button"
                    className="lg-forgot"
                    onClick={handleEsqueciSenha}
                    disabled={carregandoAuth}
                  >
                    Esqueceu sua senha?
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="lg-primary-btn"
                disabled={carregandoAuth}
              >
                <span>
                  {carregandoAuth
                    ? "Aguarde..."
                    : estaNoCadastro
                      ? "Criar conta"
                      : "Entrar"}
                </span>

                {!carregandoAuth && (
                  <ArrowRight size={17} strokeWidth={1.9} aria-hidden="true" />
                )}
              </button>
            </form>

            <div className="lg-divider">
              <span />
              <p>ou</p>
              <span />
            </div>

            <button
              type="button"
              className="lg-google-btn"
              onClick={handleGoogleLogin}
              disabled={carregandoAuth}
            >
              <svg
                className="lg-google-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M21.35 12.27c0-.72-.06-1.41-.18-2.07H12v3.92h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.91-4.18 2.91-7.24Z"
                />
                <path
                  fill="#34A853"
                  d="M12 21.5c2.63 0 4.84-.87 6.45-2.36l-3.14-2.45c-.87.58-1.98.92-3.31.92-2.54 0-4.69-1.72-5.46-4.03H3.3v2.53A9.74 9.74 0 0 0 12 21.5Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.54 13.58A5.86 5.86 0 0 1 6.23 12c0-.55.1-1.08.31-1.58V7.89H3.3A9.5 9.5 0 0 0 2.25 12c0 1.53.37 2.98 1.05 4.11l3.24-2.53Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 6.39c1.43 0 2.71.49 3.72 1.46l2.79-2.79C16.84 3.45 14.63 2.5 12 2.5a9.74 9.74 0 0 0-8.7 5.39l3.24 2.53c.77-2.31 2.92-4.03 5.46-4.03Z"
                />
              </svg>
              <span>Continuar com Google</span>
            </button>

            <p className="lg-card__foot">
              EducaCube ·{" "}
              {ehProfessor ? "Área do Professor" : "Área do Aluno"}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
