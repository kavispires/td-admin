import type { DailyEntry } from '@components/Daily/hooks';
import { getDocQueryFunction } from '@hooks/useGetFirestoreDoc';
import ReactJsonView from '@microlink/react-json-view';
import { firestore } from '@services/firebase';
import { useMutation, useQueries } from '@tanstack/react-query';
import { sortJsonKeys } from '@utils/json';
import { Button, Flex, Input, InputNumber, Select, Space, Tag, Typography } from 'antd';
import { addDays, differenceInDays, format, isValid, parseISO } from 'date-fns';
import { deleteDoc, doc } from 'firebase/firestore';
import { useMemo, useState } from 'react';
import { DailyArchiveExport } from './DailyArchiveExport';

type ArchivedGameEntry = NonNullable<
  | DailyEntry['challenges'][keyof DailyEntry['challenges']]
  | DailyEntry['contributions'][keyof DailyEntry['contributions']]
>;

export function DailyDataArchive() {
  const [startDate, setStartDate] = useState('');
  const [range, setRange] = useState(7);
  const [isValidDate, setIsValidDate] = useState(false);
  const [isQueryEnabled, setIsQueryEnabled] = useState(false);
  const [selectedGame, setSelectedGame] = useState<string>('');

  const { isLoading, isError, data } = useRangedDailyDataCheck(startDate, range, isQueryEnabled);

  const onUpdateDate = (value: string) => {
    setIsValidDate(false);
    setIsQueryEnabled(false);
    setStartDate(value.trim());
  };

  const onUpdateRange = (value: number) => {
    setIsQueryEnabled(false);
    setRange(value);
  };

  const onValidateDate = () => {
    const valid = isValid(parseISO(startDate)) && /^\d{4}-\d{2}-\d{2}$/.test(startDate);
    setIsValidDate(valid);
    setIsQueryEnabled(valid);
  };

  const selectedData = useMemo(() => {
    if (!data || Object.keys(data).length === 0) return {};

    // If no game is selected, show all data
    if (!selectedGame) return data;

    const selectedEntries = Object.values(data).map((dailyEntry) => {
      const games: Partial<Dictionary<ArchivedGameEntry>> = {
        ...dailyEntry.challenges,
        ...dailyEntry.contributions,
      };
      return games[selectedGame];
    });
    if (!selectedEntries.every((entry) => entry !== undefined)) {
      return data;
    }

    const filteredData: Dictionary<ArchivedGameEntry> = {};
    selectedEntries.forEach((entry) => {
      const number = entry.number;
      if (filteredData[number]) {
        console.error(`Duplicate entry for game ${selectedGame} with number ${number}`);
      }
      filteredData[number] = sortJsonKeys(entry, ['number', 'language', 'text']);
    });

    return filteredData;
  }, [data, selectedGame]);

  return (
    <div>
      <Typography.Title level={2}>Data Archive</Typography.Title>
      <DailyArchiveExport />

      <Flex
        align="center"
        className="mb-6"
        justify="space-between"
      >
        <Flex
          align="center"
          gap={12}
        >
          <Space.Compact>
            <Input
              onChange={(e) => onUpdateDate(e.target.value)}
              placeholder="YYYY-MM-DD"
              value={startDate}
            />
            <InputNumber
              max={100}
              min={1}
              onChange={(value) => onUpdateRange(value ?? 1)}
              value={range}
            />
            <Button
              disabled={
                !startDate || !(isValid(parseISO(startDate)) && /^\d{4}-\d{2}-\d{2}$/.test(startDate))
              }
              onClick={onValidateDate}
              type="primary"
            >
              Load
            </Button>
          </Space.Compact>

          {isValidDate && startDate && (
            <span>
              <Tag>{startDate}</Tag>
              {range > 1 && (
                <>
                  to <Tag>{format(addDays(parseISO(startDate), range - 1), 'yyyy-MM-dd')}</Tag>
                </>
              )}
            </span>
          )}

          <span>
            <Tag color={isLoading ? 'blue' : isError ? 'red' : isValidDate ? 'green' : 'gray'}>
              {isLoading ? 'Loading...' : isError ? 'Error' : isValidDate ? 'Valid' : 'Ready'}
            </Tag>
          </span>
        </Flex>

        <Flex
          align="center"
          gap={12}
        >
          <DeleteSecuredDocuments />
          <Select
            allowClear
            onChange={(value) => setSelectedGame(value)}
            options={[
              { value: '', label: 'All games' },
              { value: 'aqui-o', label: 'Aqui Ó' },
              { value: 'arte-ruim', label: 'Arte Ruim' },
              { value: 'picaco', label: 'Picaço' },
              { value: 'alienado', label: 'Alienado' },
              { value: 'estoquista', label: 'Estoquista' },
              { value: 'filmaco', label: 'Filmaço' },
              { value: 'palavreado', label: 'Palavreado' },
              { value: 'panico', label: 'Pânico' },
              { value: 'portais', label: 'Portais' },
              { value: 'quartetos', label: 'Quartetos' },
              { value: 'ta-na-cara', label: 'Tá na Cara' },
              { value: 'conjuntos', label: 'Teoria de Conjuntos' },
            ]}
            placeholder="Filter by game"
            style={{ width: 200 }}
          />
        </Flex>
      </Flex>

      <ReactJsonView
        collapsed={1}
        src={selectedData}
        theme="twilight"
      />
    </div>
  );
}

/**
 * Hook to fetch multiple daily documents within a specified date range
 * @param startDate - The starting date in YYYY-MM-DD format
 * @param range - Number of days to fetch (including the start date)
 * @param enabled - Whether the queries should be enabled
 * @returns An object with isLoading status and the fetched data
 */
const useRangedDailyDataCheck = (startDate: string, range: number, enabled: boolean) => {
  const queryOptions = useMemo(() => {
    if (!enabled || !(isValid(parseISO(startDate)) && /^\d{4}-\d{2}-\d{2}$/.test(startDate))) {
      return [];
    }

    const options = [];
    const start = parseISO(startDate);

    for (let i = 0; i < range; i++) {
      const currentDate = format(addDays(start, i), 'yyyy-MM-dd');
      options.push({
        queryKey: ['firebase', 'diario', currentDate],
        queryFn: getDocQueryFunction<DailyEntry>('diario', currentDate),
        enabled: true,
      });
    }

    return options;
  }, [startDate, range, enabled]);

  const results = useQueries({
    queries: queryOptions,
  });

  const isLoading = results.some((result) => result.isLoading);
  const isError = results.some((result) => result.isError);
  const data = useMemo(() => {
    if (isLoading || isError) return {};

    return results.reduce(
      (acc, result, index) => {
        if (result.data && Object.keys(result.data).length > 0) {
          const currentDate = format(addDays(parseISO(startDate), index), 'yyyy-MM-dd');
          acc[currentDate] = result.data;
        }
        return acc;
      },
      {} as Record<string, DailyEntry>,
    );
  }, [results, startDate, isLoading, isError]);

  return {
    isLoading,
    isError,
    data,
    results,
  };
};

function DeleteSecuredDocuments() {
  const mutation = useMutation({
    mutationFn: async () => {
      const startDocId = '2024-01-01';
      const endDocId = '2024-04-30';
      try {
        const startDate = parseISO(startDocId);
        const endDate = parseISO(endDocId);

        for (let i = 0; i <= differenceInDays(endDate, startDate); i++) {
          const currentDate = format(addDays(startDate, i), 'yyyy-MM-dd');
          const docRef = doc(firestore, 'diario', currentDate);
          await deleteDoc(docRef);
        }
      } catch (error) {
        throw new Error(error as string);
      }
    },
    onError: (error) => {
      console.error('Error deleting documents:', error);
    },
    onSuccess: () => {
      console.log(' Documents deleted successfully');
    },
  });

  return (
    <Button
      danger
      disabled
      loading={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      Delete secured documents
    </Button>
  );
}
