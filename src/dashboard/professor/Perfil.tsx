import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { LogOut } from "lucide-react";
import { auth } from "../../lib/firebase";
import { limparConversasLocaisAura } from "../../lib/aura-storage";
import { Cabecalho, useTitulo } from "../comuns";
import { useProfessor } from "./ProfessorDados";

export default function Perfil() {
  useTitulo("Perfil");
  const { estado } = useProfessor();
  const [u, setU] = useState<User | null>(() => auth.currentUser);

  useEffect(() => onAuthStateChanged(auth, (user) => setU(user)), []);

  return (
    <>
      <Cabecalho titulo="Perfil" descricao="Dados da sua conta docente no EducaCube." />

      <section className="edc-cartao" aria-label="Dados da conta">
        <div className="edc-perfil-topo">
          {u?.photoURL ? (
            <img src={u.photoURL} alt={u.displayName || u.email || "Foto"} className="edc-perfil-foto" referrerPolicy="no-referrer" />
          ) : (
            <span className="edc-perfil-monograma" aria-hidden="true">
              {(u?.displayName || u?.email || "?").trim().charAt(0).toLocaleUpperCase("pt-BR")}
            </span>
          )}
          <div>
            <h2>{u?.displayName || "Conta Docente"}</h2>
            <p className="edc-item-meta">{u?.email ?? "—"}</p>
          </div>
        </div>
        <dl className="edc-dl">
          <div>
            <dt>Nome</dt>
            <dd>{u?.displayName || "Não informado"}</dd>
          </div>
          <div>
            <dt>E-mail</dt>
            <dd>{u?.email ?? "—"}</dd>
          </div>
          <div>
            <dt>E-mail verificado</dt>
            <dd>{u?.emailVerified ? "Sim" : "Não"}</dd>
          </div>
          <div>
            <dt>Tipo de conta</dt>
            <dd>Professor</dd>
          </div>
          <div>
            <dt>Turmas ativas</dt>
            <dd>{estado.status === "pronto" ? estado.resumo.turmas : "—"}</dd>
          </div>
        </dl>
        <p className="edc-item-meta">
          O tipo de conta é definido no cadastro e não pode ser trocado: um e-mail de professor não vira aluno, e vice-versa.
        </p>
      </section>

      <div>
        <button
          type="button"
          className="edc-btn edc-btn-secundario"
          onClick={() => {
            limparConversasLocaisAura();
            void auth.signOut();
          }}
        >
          <LogOut aria-hidden="true" size={16} /> Sair da conta
        </button>
      </div>
    </>
  );
}
