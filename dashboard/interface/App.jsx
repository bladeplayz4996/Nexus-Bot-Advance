import { Navigate, Route, Routes } from 'react-router-dom';
import { useSession } from './context/session_context.jsx';
import AppShell from './layout/app_shell_ui.jsx';
import LandingPage from './pages/landing_ui.jsx';
import GuildSelectPage from './pages/guild_select_ui.jsx';
import GeneralPage from './pages/general_ui.jsx';
import MessagingPage from './pages/messaging_ui.jsx';
import CommandsPage from './pages/commands_ui.jsx';
import EngagementPage from './pages/engagement_ui.jsx';
import RolesPage from './pages/roles_ui.jsx';
import ModerationPage from './pages/moderation_ui.jsx';
import SocialFeedsPage from './pages/social_feeds_ui.jsx';
import UtilitiesPage from './pages/utilities_ui.jsx';
import EconomyPage from './pages/economy_engine_ui.jsx';
import NotFoundPage from './pages/not_found_ui.jsx';
import LoadingScreen from './shared/loading_ui.jsx';

export default function App() {
  const { status } = useSession();

  if (status === 'loading') return <LoadingScreen />;

  return (
    <Routes>
      <Route
        path="/"
        element={
          status === 'authenticated'
            ? <Navigate to="/guilds" replace />
            : <LandingPage />
        }
      />
      <Route
        path="/guilds"
        element={
          status === 'authenticated'
            ? <GuildSelectPage />
            : <Navigate to="/" replace />
        }
      />
      <Route
        path="/g/:guildId"
        element={
          status === 'authenticated'
            ? <AppShell />
            : <Navigate to="/" replace />
        }
      >
        <Route index element={<Navigate to="general/main" replace />} />
        <Route path="general/:itemKey" element={<GeneralPage />} />
        <Route path="messaging/:itemKey" element={<MessagingPage />} />
        <Route path="commands/:itemKey" element={<CommandsPage />} />
        <Route path="engagement/:itemKey" element={<EngagementPage />} />
        <Route path="roles/:itemKey" element={<RolesPage />} />
        <Route path="moderation/:itemKey" element={<ModerationPage />} />
        <Route path="social-feeds/:itemKey" element={<SocialFeedsPage />} />
        <Route path="utilities/:itemKey" element={<UtilitiesPage />} />
        <Route path="economy/:itemKey" element={<EconomyPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}