import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { BookOpen, CalendarDays, ClipboardList, LayoutDashboard, TrendingUp, User as UserIcon } from "lucide-react";
import { auth } from "../../lib/firebase";
import Shell, { type ItemMenu } from "../Shell";
import { AlunoDados, useAluno } from "./AlunoDados";
import { aFazer, atrasadas } from "./logica";
import { ROTA } from "./rotas";

function AlunoShellInterno() {
  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);
  const { estado } = useAluno();

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUsuario(u));
  }, []);

  const itens = useMemo<ItemMenu[]>(() => {
    const pendentes = estado.status === "pronto" ? aFazer(estado.atividades).length : 0;
    const temAtrasada = estado.status === "pronto" && atrasadas(estado.atividades).length > 0;
    return [
      { to: ROTA.inicio, rotulo: "Início", icone: LayoutDashboard, fim: true },
      { to: ROTA.atividades, rotulo: "Atividades", icone: ClipboardList, badge: pendentes, badgeAlerta: temAtrasada },
      { to: ROTA.disciplinas, rotulo: "Disciplinas", icone: BookOpen },
      { to: ROTA.progresso, rotulo: "Progresso", icone: TrendingUp },
      { to: ROTA.agenda, rotulo: "Agenda", icone: CalendarDays },
      { to: ROTA.perfil, rotulo: "Perfil", icone: UserIcon },
    ];
  }, [estado]);

  return (
    <Shell
      papel="aluno"
      itens={itens}
      nome={usuario?.displayName ?? ""}
      email={usuario?.email ?? ""}
      foto={usuario?.photoURL ?? null}
    />
  );
}

export default function AlunoLayout() {
  return (
    <AlunoDados>
      <AlunoShellInterno />
    </AlunoDados>
  );
}
