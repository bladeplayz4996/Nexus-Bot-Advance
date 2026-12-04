import { useParams } from 'react-router-dom';
import FeatureForm from '../shared/feature_form_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';
import { FEATURE_SCHEMAS } from '../lib/feature_schemas.js';

const MAP = {
  'levels': 'levels',
  'leaderboard': 'levels',
  'stats': 'levels',
  'temp-voice': 'temp_voice',
  'stat-channels': 'stat_channels',
  'starboard': 'starboard',
  'birthdays': 'birthdays',
  'voice-text-link': 'voice_text_link',
};

export default function EngagementPage() {
  const { itemKey } = useParams();
  const featureKey = MAP[itemKey];
  const schema = featureKey ? FEATURE_SCHEMAS[featureKey] : null;
  if (schema) return <FeatureForm key={featureKey} featureKey={featureKey} schema={schema} />;
  return <SectionPlaceholder title="Server Engagement" description="Select a submenu item." />;
}