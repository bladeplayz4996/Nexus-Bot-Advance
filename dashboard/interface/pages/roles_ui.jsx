import { useParams } from 'react-router-dom';
import FeatureForm from '../shared/feature_form_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';
import { FEATURE_SCHEMAS } from '../lib/feature_schemas.js';

const MAP = {
  'auto-roles': 'auto_roles',
  'reaction-roles': 'reaction_roles',
  'temp-roles': 'auto_roles',
  'persistent-roles': 'persistent_roles',
  'tag-role': 'tag_role',
  'factions': 'factions',
};

export default function RolesPage() {
  const { itemKey } = useParams();
  const featureKey = MAP[itemKey];
  const schema = featureKey ? FEATURE_SCHEMAS[featureKey] : null;
  if (schema) return <FeatureForm key={featureKey} featureKey={featureKey} schema={schema} />;
  return <SectionPlaceholder title="Roles" description="Select a submenu item." />;
}