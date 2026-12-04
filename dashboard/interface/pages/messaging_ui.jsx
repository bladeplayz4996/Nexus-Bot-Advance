import { useParams } from 'react-router-dom';
import FeatureForm from '../shared/feature_form_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';
import { FEATURE_SCHEMAS } from '../lib/feature_schemas.js';

const MAP = {
  'announcements-join': 'welcome',
  'announcements-leave': 'leave',
  'announcements-ban': 'ban_announcement',
  'announcements-boost': 'boost_announcement',
  'message-builder': 'templates',
  'templates': 'templates',
  'actions': 'actions',
  'auto-responders': 'auto_responders',
  'auto-threads': 'auto_threads',
  'sticky': 'sticky',
  'ticketing': 'tickets',
  'giveaways': 'giveaways',
  'forms': 'forms',
  'calendar': 'calendar',
  'tags': 'tags',
};

export default function MessagingPage() {
  const { itemKey } = useParams();
  const featureKey = MAP[itemKey];
  const schema = featureKey ? FEATURE_SCHEMAS[featureKey] : null;

  if (schema) return <FeatureForm key={featureKey} featureKey={featureKey} schema={schema} />;

  return (
    <SectionPlaceholder
      title="Messaging"
      description={itemKey ? `No feature mapped for "${itemKey}".` : 'Select a submenu item.'}
    />
  );
}