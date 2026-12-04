import { DataLoadingWrapper } from '@components/DataLoadingWrapper';
import { ItemAttributionFilters } from '@components/Items/Attributes/ItemAttributionFilters';
import { ItemAttributionPageContent } from '@components/Items/Attributes/ItemAttributionPageContent';
import {
  ItemsAttributeValuesProvider,
  useItemsAttributeValuesContext,
} from '@components/Items/context/ItemsAttributeValuesContext';
import { PageLayout } from '@components/Layout';
import { PageSider } from '@components/Layout/PageSider';
import { Layout } from 'antd';

function ItemsAttributionPage() {
  const { isLoading, error, hasResponseData } = useItemsAttributeValuesContext();

  return (
    <PageLayout
      subtitle="Attribution"
      title="Items"
    >
      <Layout hasSider>
        <PageSider>
          <ItemAttributionFilters />
        </PageSider>

        <Layout.Content className="content">
          <DataLoadingWrapper
            error={error}
            hasResponseData={hasResponseData}
            isLoading={isLoading}
          >
            <ItemAttributionPageContent />
          </DataLoadingWrapper>
        </Layout.Content>
      </Layout>
    </PageLayout>
  );
}

function ItemsAttribution() {
  return (
    <ItemsAttributeValuesProvider>
      <ItemsAttributionPage />
    </ItemsAttributeValuesProvider>
  );
}

export default ItemsAttribution;
