import { useParams } from 'react-router-dom';
import FeatureForm from '../shared/feature_form_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';
import { FEATURE_SCHEMAS } from '../lib/feature_schemas.js';

export default function SocialFeedsPage() {
  const { itemKey } = useParams();
  if (itemKey === 'youtube' || itemKey === 'twitch') {
    const schema = FEATURE_SCHEMAS.social_feeds;
    return <FeatureForm key="social_feeds" featureKey="social_feeds" schema={schema} />;
  }
  return <SectionPlaceholder title="Social Feeds" description="Select a submenu item." />;
}