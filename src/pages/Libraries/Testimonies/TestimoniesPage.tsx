import { DataLoadingWrapper } from '@components/DataLoadingWrapper';
import { PageLayout } from '@components/Layout';
import { PageSider } from '@components/Layout/PageSider';
import { useTestimoniesResource } from '@components/Testimonies/hooks/useTestimoniesResource';
import { TestimoniesContent } from '@components/Testimonies/TestimoniesContent';
import { TestimoniesFilters } from '@components/Testimonies/TestimoniesFilters';
import { Layout } from 'antd';
import { isEmpty } from 'lodash';

export function TestimoniesPage() {
  const testimonyResourceQuery = useTestimoniesResource();

  return (
    <PageLayout
      subtitle="Suspect Testimony Rates"
      title="Testimonies"
    >
      <Layout hasSider>
        <PageSider>
          <TestimoniesFilters {...testimonyResourceQuery} />
        </PageSider>

        <Layout.Content className="content">
          <DataLoadingWrapper
            error={testimonyResourceQuery.error}
            hasResponseData={!isEmpty(testimonyResourceQuery.data)}
            isLoading={testimonyResourceQuery.isLoading}
          >
            <TestimoniesContent {...testimonyResourceQuery} />
          </DataLoadingWrapper>
        </Layout.Content>
      </Layout>
    </PageLayout>
  );
}

export default TestimoniesPage;
