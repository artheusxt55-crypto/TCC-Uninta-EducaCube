import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { LayoutDashboard, Users, User as UserIcon } from "lucide-react";
import { auth } from "../../lib/firebase";
import Shell, { type ItemMenu } from "../Shell";
import { ProfessorDados, useProfessor } from "./ProfessorDados";
import { ROTA } from "./rotas";

function ProfessorShellInterno() {
  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);
  const { estado } = useProfessor();

  useEffect(() => onAuthStateChanged(auth, (u) => setUsuario(u)), []);

  const itens = useMemo<ItemMenu[]>(() => {
    const aCorrigir = estado.status === "pronto" ? estado.resumo.a_corrigir : 0;
    return [
      { to: ROTA.inicio, rotulo: "Início", icone: LayoutDashboard, fim: true },
      { to: ROTA.turmas, rotulo: "Turmas", icone: Users, badge: aCorrigir, badgeAlerta: aCorrigir > 0 },
      { to: ROTA.perfil, rotulo: "Perfil", icone: UserIcon },
    ];
  }, [estado]);

  return (
    <Shell
      papel="professor"
      itens={itens}
      nome={usuario?.displayName ?? ""}
      email={usuario?.email ?? ""}
      foto={usuario?.photoURL ?? null}
    />
  );
}

export default function ProfessorLayout() {
  return (
    <ProfessorDados>
      <ProfessorShellInterno />
    </ProfessorDados>
  );
}
