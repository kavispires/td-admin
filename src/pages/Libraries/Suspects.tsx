import { DataLoadingWrapper } from '@components/DataLoadingWrapper';
import { PageLayout } from '@components/Layout';
import { PageSider } from '@components/Layout/PageSider';
import { SuspectsContent } from '@components/Suspects/SuspectsContent';
import { SuspectsFilters } from '@components/Suspects/SuspectsFilters';
import { useQueryParams } from '@hooks/useQueryParams';
import { useResourceFirestoreData } from '@hooks/useResourceFirestoreData';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { Layout } from 'antd';
import { isEmpty } from 'lodash';

function Suspects() {
  const { is } = useQueryParams();
  const suspectsQuery = useResourceFirestoreData<SuspectCardData>({
    tdrResourceName: 'suspects',
    firestoreDocId: 'suspects',
    serialize: true,
  });
  const suspectsExtendedInfoQuery = useResourceFirestoreData<SuspectExtendedInfoData>({
    tdrResourceName: 'suspects-extended-info',
    firestoreDocId: 'suspectsExtendedInfo',
    serialize: true,
  });

  return (
    <PageLayout
      subtitle="Information"
      title="Suspects"
    >
      <Layout hasSider>
        <PageSider>
          <SuspectsFilters
            suspectsExtendedInfoQuery={suspectsExtendedInfoQuery}
            suspectsQuery={suspectsQuery}
          />
        </PageSider>

        <Layout.Content className="content">
          <DataLoadingWrapper
            error={suspectsQuery.error || suspectsExtendedInfoQuery.error}
            hasResponseData={
              is('display', 'stats')
                ? suspectsQuery.isSuccess && suspectsExtendedInfoQuery.isSuccess
                : !isEmpty(suspectsQuery.data) && !isEmpty(suspectsExtendedInfoQuery.data)
            }
            isLoading={suspectsQuery.isLoading || suspectsExtendedInfoQuery.isLoading}
          >
            <SuspectsContent
              suspectsExtendedInfoQuery={suspectsExtendedInfoQuery}
              suspectsQuery={suspectsQuery}
            />
          </DataLoadingWrapper>
        </Layout.Content>
      </Layout>
    </PageLayout>
  );
}

export default Suspects;
