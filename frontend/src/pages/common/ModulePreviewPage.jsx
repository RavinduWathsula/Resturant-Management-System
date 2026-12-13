import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, Card, PageContainer, PageHeader } from '../../components/ui';

export function ModulePreviewPage({ title, subtitle, phase = 'Upcoming Phase' }) {
  const { defaultRoute } = useAuth();

  return (
    <PageContainer>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={<Badge variant="info">{phase}</Badge>}
      />

      <Card className="p-10 text-center">
        <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto mb-4">
          <Layers className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">{title} Module Ready</h2>
        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
          This route is protected by role-based permissions and wired into the enterprise design system. Full database-backed workflows will be connected in its dedicated build phase.
        </p>
        <div className="mt-6">
          <Link to={defaultRoute}>
            <Button variant="secondary">
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </Card>
    </PageContainer>
  );
}
