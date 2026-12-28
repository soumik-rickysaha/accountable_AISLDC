import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { fetchContacts } from "./api/contacts";
import { createDeal } from "./api/deals";
import { fetchOrganizations } from "./api/organizations";
import type { DealPayload } from "./api/types";
import { AppShell } from "./components/AppShell";
import { DealFormModal } from "./components/DealFormModal";
import { ContactDetailPage } from "./pages/ContactDetailPage";
import { ContactsPage } from "./pages/ContactsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DealDetailPage } from "./pages/DealDetailPage";
import { DealsPage } from "./pages/DealsPage";
import { OrganizationDetailPage } from "./pages/OrganizationDetailPage";
import { OrganizationsPage } from "./pages/OrganizationsPage";
import { PipelinePage } from "./pages/PipelinePage";

function AppRoutes() {
  const queryClient = useQueryClient();
  const [globalDealOpen, setGlobalDealOpen] = useState(false);

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
    enabled: globalDealOpen,
  });

  const contactsQuery = useQuery({
    queryKey: ["contacts", "", "all"],
    queryFn: () => fetchContacts(),
    enabled: globalDealOpen,
  });

  const createDealMutation = useMutation({
    mutationFn: (payload: DealPayload) => createDeal(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  return (
    <>
      <Routes>
        <Route element={<AppShell onAddDeal={() => setGlobalDealOpen(true)} />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/organizations" element={<OrganizationsPage />} />
          <Route path="/organizations/:id" element={<OrganizationDetailPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/contacts/:id" element={<ContactDetailPage />} />
          <Route path="/deals" element={<DealsPage />} />
          <Route path="/deals/:id" element={<DealDetailPage />} />
          <Route path="/pipeline" element={<PipelinePage />} />
        </Route>
      </Routes>

      <DealFormModal
        open={globalDealOpen}
        organizations={orgsQuery.data ?? []}
        contacts={contactsQuery.data ?? []}
        onClose={() => setGlobalDealOpen(false)}
        onSubmit={async (payload) => {
          await createDealMutation.mutateAsync(payload);
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
