import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SCHOOL_ID = "00000000-0000-0000-0000-000000000001";
const ROLES = ["admin", "secretaria", "professor", "financeiro"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");

    // The caller's JWT identifies who is asking. A valid admin session is
    // required for everything except initial bootstrap (no staff accounts yet).
    let callerClient = null;
    if (token && token !== import.meta.env.SUPABASE_ANON_KEY) {
      callerClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } },
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action;

    // ---------- Bootstrap: create first admin when no staff exists ----------
    if (action === "bootstrap") {
      const adminService = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      );

      const { count } = await adminService
        .from("profiles")
        .select("id", { count: "exact", head: true });

      if ((count ?? 0) > 0) {
        return json({ error: "A configuração inicial já foi efetuada." }, 403);
      }

      const { email, password, full_name, phone } = body;
      if (!email || !password || !full_name) {
        return json({ error: "Email, palavra-passe e nome são obrigatórios." }, 400);
      }
      if (String(password).length < 6) {
        return json({ error: "A palavra-passe deve ter pelo menos 6 caracteres." }, 400);
      }

      const { data, error } = await adminService.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name,
          role: "admin",
          phone: phone ?? null,
          school_id: SCHOOL_ID,
        },
      });

      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, user_id: data.user?.id });
    }

    // ---------- Admin-only actions ----------
    if (!callerClient) {
      return json({ error: "Sessão inválida." }, 401);
    }

    const { data: profileData } = await callerClient
      .from("profiles")
      .select("role, active")
      .eq("id", (await callerClient.auth.getUser()).data.user?.id ?? "")
      .maybeSingle();

    if (!profileData?.active || profileData.role !== "admin") {
      return json({ error: "Apenas o administrador pode gerir funcionários." }, 403);
    }

    const adminService = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    if (action === "create") {
      const { email, password, full_name, role, phone } = body;
      if (!email || !password || !full_name || !role) {
        return json({ error: "Preencha email, nome, função e palavra-passe." }, 400);
      }
      if (!ROLES.includes(role)) {
        return json({ error: "Função inválida." }, 400);
      }
      if (String(password).length < 6) {
        return json({ error: "A palavra-passe deve ter pelo menos 6 caracteres." }, 400);
      }

      const { data, error } = await adminService.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name,
          role,
          phone: phone ?? null,
          school_id: SCHOOL_ID,
          must_change_password: true,
        },
      });

      if (error) {
        if (error.message.includes("already registered")) {
          return json({ error: "Já existe uma conta com este email." }, 400);
        }
        return json({ error: error.message }, 400);
      }
      return json({ ok: true, user_id: data.user?.id });
    }

    if (action === "update_role" || action === "deactivate" || action === "activate") {
      const { user_id, role } = body;
      if (!user_id) return json({ error: "Identificador do funcionário em falta." }, 400);

      if (action === "update_role") {
        if (!ROLES.includes(role)) return json({ error: "Função inválida." }, 400);
        const { error } = await adminService.auth.admin.updateUserById(user_id, {
          user_metadata: { role },
        });
        if (error) return json({ error: error.message }, 400);
        const { error: profErr } = await adminService
          .from("profiles")
          .update({ role })
          .eq("id", user_id);
        if (profErr) return json({ error: profErr.message }, 400);
        return json({ ok: true });
      }

      const active = action === "activate";
      const { error } = await adminService
        .from("profiles")
        .update({ active })
        .eq("id", user_id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "reset_password") {
      const { user_id, password } = body;
      if (!user_id || !password) return json({ error: "Indique o funcionário e a nova palavra-passe." }, 400);
      if (String(password).length < 6) {
        return json({ error: "A palavra-passe deve ter pelo menos 6 caracteres." }, 400);
      }
      const { error } = await adminService.auth.admin.updateUserById(user_id, { password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Erro inesperado." }, 500);
  }
});
