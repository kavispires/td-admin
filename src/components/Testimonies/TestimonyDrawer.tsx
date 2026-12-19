import { SuspectImageCard } from '@components/Suspects/SuspectImageCard';
import type { useTestimoniesResource } from '@components/Testimonies/hooks/useTestimoniesResource';
import { useQueryParams } from '@hooks/useQueryParams';
import {
  Button,
  Flex,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Switch,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import { cloneDeep, keyBy, sample, sampleSize } from 'lodash';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSwipeable } from 'react-swipeable';
import { useEffectOnce, useStateWithHistory, useWindowSize } from 'react-use';
import { countAnswersAbsoluteTotal, filterTestimonySuspects } from './utils';

export type TestimoniesContentProps = ReturnType<typeof useTestimoniesResource>;

type TestimonyDrawerProps = {
  suspects: TestimoniesContentProps['suspects'];
  questions: TestimoniesContentProps['questions'];
  answers: TestimoniesContentProps['data'];
  addEntryToUpdate: TestimoniesContentProps['addEntryToUpdate'];
};

export function TestimonyDrawer(props: TestimonyDrawerProps) {
  const { addParam } = useQueryParams();

  const nonDeprecatedQuestions = useMemo(() => {
    return keyBy(
      Object.values(props.questions).filter((question) => !question.deprecated),
      'id',
    );
  }, [props.questions]);

  return (
    <Flex
      gap={8}
      vertical
    >
      <Button
        block
        onClick={() => addParam('testify', 'single')}
      >
        Testify Drawer
      </Button>
      <Button
        block
        onClick={() => addParam('testify', 'group')}
      >
        Testify Group
      </Button>
      <SingleDrawerContent {...props} />
      <GroupDrawerContent
        {...props}
        questions={nonDeprecatedQuestions}
      />
    </Flex>
  );
}

function SingleDrawerContent({ suspects, questions, answers, addEntryToUpdate }: TestimonyDrawerProps) {
  const { width, height } = useWindowSize();
  const { is, removeParam } = useQueryParams();
  const [state, setState, _stateHistory] = useStateWithHistory<{
    suspectId: string | null;
    testimonyId: string | null;
  }>();

  const handlers = useSwipeable({
    onSwipedLeft: () => alert('Swiped Left'),
    onSwipedRight: () => alert('Swiped Right'),
    onSwipedUp: () => alert('Swiped Up'),
    preventScrollOnSwipe: true,
    trackTouch: true,
    trackMouse: true,
  });

  const getRandom = () => {
    const eligibleSuspects = filterTestimonySuspects(suspects);
    setState({
      suspectId: sample(Object.keys(eligibleSuspects)) || null,
      testimonyId: sample(Object.keys(questions)) || null,
    });
  };

  const onSkip = () => {
    getRandom();
  };

  const onYes = () => {
    if (state?.suspectId && state?.testimonyId) {
      const newAnswers = cloneDeep(answers[state?.testimonyId ?? ''] ?? {});
      newAnswers[state.suspectId] = [...(newAnswers[state.suspectId] || []), 1];
      addEntryToUpdate(state.testimonyId ?? '', newAnswers);
      getRandom();
    }
  };

  const onNo = () => {
    if (state?.suspectId && state?.testimonyId) {
      const newAnswers = cloneDeep(answers[state?.testimonyId ?? ''] ?? {});
      newAnswers[state.suspectId] = [...(newAnswers[state.suspectId] || []), -1];
      addEntryToUpdate(state.testimonyId ?? '', newAnswers);
      getRandom();
    }
  };

  const hasEntry = !!state?.suspectId && !!state?.testimonyId;

  return (
    <Modal
      footer={null}
      onCancel={() => removeParam('testify')}
      open={is('testify', 'single')}
      title={<Typography>Does this person do this??</Typography>}
      width={width - 64}
    >
      <div {...handlers}>
        {hasEntry && (
          <Flex
            align="center"
            className="mb-8"
            gap={8}
            justify="center"
            vertical
          >
            <SuspectImageCard
              cardId={state.suspectId ?? ''}
              cardWidth={Math.max(height / 4, 128)}
            />
            <Typography.Title
              className="text-center"
              level={5}
            >
              {questions[state.testimonyId ?? '']?.statement}
            </Typography.Title>
          </Flex>
        )}

        <Space.Compact
          block
          className="mb-8"
          size="large"
        >
          <Button
            block
            disabled={!hasEntry}
            icon="👎"
            onClick={onNo}
            style={{ height: 64 }}
          >
            No
          </Button>
          <Button
            block
            onClick={onSkip}
            style={{ height: 64 }}
          >
            Skip
          </Button>
          <Button
            block
            disabled={!hasEntry}
            icon="👍"
            iconPlacement="end"
            onClick={onYes}
            style={{ height: 64 }}
          >
            Yes
          </Button>
        </Space.Compact>
      </div>
    </Modal>
  );
}

type PendingValues = null | -4 | 4;
type PendingSuspectsDict = Record<string, PendingValues>;

function GroupDrawerContent({ suspects, questions, answers, addEntryToUpdate }: TestimonyDrawerProps) {
  const { token } = theme.useToken();
  const { width, height } = useWindowSize();
  const { is, removeParam } = useQueryParams();
  const [state, setState, _stateHistory] = useStateWithHistory<{
    suspectsIds: PendingSuspectsDict;
    testimonyId: string | null;
  }>();
  const [numberOfSuspects, setNumberOfSuspects] = useState(6);
  const [isRandomQuestion, setIsRandomQuestion] = useState(true);
  const [selectedTestimonyId, setSelectedTestimonyId] = useState<string | null>(null);

  // Track evaluated suspects per question during the drawer session
  const evaluatedSuspectsRef = useRef<Record<string, Set<string>>>({});

  const getRandom = () => {
    const currentTestimonyId = isRandomQuestion ? sample(Object.keys(questions)) : selectedTestimonyId;

    if (!currentTestimonyId) return;

    const eligibleSuspects = filterTestimonySuspects(suspects);
    const evaluatedForQuestion = evaluatedSuspectsRef.current[currentTestimonyId] || new Set();

    const suspectsSet = sampleSize(
      Object.keys(eligibleSuspects).filter((suspectId) => {
        // Skip if already evaluated for this question in this session
        if (evaluatedForQuestion.has(suspectId)) {
          return false;
        }
        const existingAnswers = answers[currentTestimonyId ?? '']?.[suspectId] || [];
        const absValue = countAnswersAbsoluteTotal(existingAnswers);
        return absValue < 4;
      }),
      numberOfSuspects,
    ).reduce((acc: PendingSuspectsDict, id) => {
      acc[id] = null;
      return acc;
    }, {});

    setState({
      suspectsIds: suspectsSet,
      testimonyId: currentTestimonyId,
    });
  };

  useEffectOnce(() => getRandom());

  // biome-ignore lint/correctness/useExhaustiveDependencies: no functions on dependencies
  useEffect(() => {
    if (!isRandomQuestion && selectedTestimonyId) {
      getRandom();
    }
  }, [selectedTestimonyId, isRandomQuestion]);

  const onNext = () => {
    // Track all suspects shown in this round (both judged and skipped)
    if (state?.testimonyId) {
      if (!evaluatedSuspectsRef.current[state.testimonyId]) {
        evaluatedSuspectsRef.current[state.testimonyId] = new Set();
      }
      Object.keys(state.suspectsIds).forEach((suspectId) => {
        evaluatedSuspectsRef.current[state.testimonyId!].add(suspectId);
      });
    }

    // From the judged suspects, only keep the ones that have a value (4 or -4) and add to the answers
    const judgedSuspects = Object.entries(state?.suspectsIds ?? {}).reduce(
      (acc: Record<string, (-4 | 4)[]>, [id, value]) => {
        if (value !== null) {
          acc[id] = [value];
        }
        return acc;
      },
      {},
    );
    if (state?.testimonyId && Object.keys(judgedSuspects).length > 0) {
      const newAnswers = cloneDeep(answers[state.testimonyId] ?? {});
      Object.entries(judgedSuspects).forEach(([id, values]) => {
        newAnswers[id] = [...(newAnswers[id] || []), ...values];
      });

      addEntryToUpdate(state.testimonyId, newAnswers);
    } else {
      console.log('No testimonyId or no judged suspects found, likely skipped');
    }

    getRandom();
  };

  const hasEntry = !!state?.suspectsIds && !!state?.testimonyId;
  const sampleValues = Object.values(state?.suspectsIds ?? {});
  const sampleStatus = [
    { label: 'No', count: sampleValues.filter((value) => value === -4).length, color: token.colorError },
    {
      label: 'Unrated',
      count: sampleValues.filter((value) => value === null).length,
      color: token.colorTextQuaternary,
    },
    { label: 'Yes', count: sampleValues.filter((value) => value === 4).length, color: token.colorSuccess },
  ];
  const sampleStatusDescription = sampleValues.length
    ? sampleStatus
        .map(({ label, count }) => `${label}: ${Math.round((count / sampleValues.length) * 100)}%`)
        .join('; ')
    : 'No suspects in the current sample';

  const onSetAllNullTo = (value: -4 | 4) => {
    setState((prev) => {
      if (!prev) return prev;

      const newSuspectsIds = Object.entries(prev.suspectsIds).reduce(
        (acc: PendingSuspectsDict, [id, val]) => {
          acc[id] = val === null ? value : val;
          return acc;
        },
        {},
      );

      return {
        ...prev,
        suspectsIds: newSuspectsIds,
      };
    });
  };

  return (
    <Modal
      footer={null}
      onCancel={() => {
        evaluatedSuspectsRef.current = {};
        removeParam('testify');
      }}
      open={is('testify', 'group')}
      title={<Typography>Do these people do this??</Typography>}
      width={width - 64}
    >
      <div>
        {hasEntry && (
          <Flex
            align="center"
            className="mb-8"
            gap={8}
            justify="center"
            vertical
          >
            <Flex
              align="center"
              gap={6}
              justify="center"
              wrap="wrap"
            >
              <Typography.Text>Number of Suspects:</Typography.Text>
              <InputNumber
                onChange={(value) => setNumberOfSuspects(value ?? 6)}
                size="small"
                value={numberOfSuspects}
              />
              <Typography.Text>Random Question:</Typography.Text>
              <Switch
                checked={isRandomQuestion}
                onChange={(checked) => {
                  setIsRandomQuestion(checked);
                  if (checked) {
                    setSelectedTestimonyId(null);
                  }
                }}
                size="small"
              />
              {!isRandomQuestion && (
                <>
                  <Typography.Text>Question:</Typography.Text>
                  <Select
                    filterOption={(input, option) => {
                      return (option?.label ?? '').toLowerCase().includes(input.toLowerCase());
                    }}
                    onChange={(value) => {
                      setSelectedTestimonyId(value);
                    }}
                    options={Object.entries(questions).map(([id, question]) => ({
                      value: id,
                      label: `${id} - ${question.statement}`,
                    }))}
                    placeholder="Type ID or statement text..."
                    showSearch
                    size="small"
                    style={{ width: 350 }}
                    value={selectedTestimonyId}
                  />
                </>
              )}
            </Flex>
            <Typography.Title
              className="text-center"
              level={4}
            >
              {state.testimonyId} - {questions[state.testimonyId ?? '']?.statement}
            </Typography.Title>
            <Flex
              gap={8}
              justify="center"
              wrap="wrap"
            >
              {Object.keys(state.suspectsIds).map((suspectId) => (
                <Flex
                  align="center"
                  justify="center"
                  key={suspectId}
                  vertical
                >
                  <Typography.Text className="text-center">
                    {suspects[suspectId]?.name?.pt || 'Unknown'}
                  </Typography.Text>
                  <SuspectImageCard
                    cardId={suspectId}
                    cardWidth={Math.min(Math.max(height / 3, 128), 128)}
                    key={suspectId}
                  />
                  <Segmented
                    onChange={(value) =>
                      setState((prev) => {
                        if (!prev) return prev;

                        return {
                          ...prev,
                          suspectsIds: {
                            ...prev.suspectsIds,
                            [suspectId]: value as PendingValues,
                          },
                        };
                      })
                    }
                    options={[
                      { value: -4, icon: '👎' },
                      { value: null, icon: '♾' },
                      { value: 4, icon: '👍' },
                    ]}
                    shape="round"
                    size="large"
                    value={state.suspectsIds[suspectId]}
                  />
                </Flex>
              ))}
            </Flex>
          </Flex>
        )}

        <Flex
          align="center"
          className="mt-8"
          gap={8}
          justify="space-between"
          wrap="wrap"
        >
          <span />
          <Flex gap={8}>
            <Button onClick={() => onSetAllNullTo(-4)}>Set all ♾ to 👎</Button>
            <Button onClick={() => onSetAllNullTo(4)}>Set all ♾ to 👍</Button>
          </Flex>
          <Flex
            align="center"
            gap={8}
          >
            <Tooltip
              title={sampleStatusDescription}
              trigger={['hover', 'focus']}
            >
              <Flex
                aria-label={`Current sample: ${sampleStatusDescription}`}
                role="img"
                style={{
                  width: 120,
                  height: 24,
                  flexShrink: 0,
                  borderRadius: token.borderRadiusSM,
                  overflow: 'hidden',
                  background: token.colorTextQuaternary,
                }}
                tabIndex={0}
              >
                {sampleStatus.map(({ label, count, color }) => (
                  <span
                    aria-hidden="true"
                    key={label}
                    style={{
                      width: `${sampleValues.length ? (count / sampleValues.length) * 100 : 0}%`,
                      background: color,
                    }}
                  />
                ))}
              </Flex>
            </Tooltip>
            <Button
              onClick={onNext}
              size="large"
            >
              Next Set
            </Button>
          </Flex>
        </Flex>
      </div>
    </Modal>
  );
}
