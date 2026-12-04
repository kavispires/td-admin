import { fetchGenerativeContent } from '@services/aiGenerator';
import { type UseMutationOptions, useMutation } from '@tanstack/react-query';

/**
 * Custom hook to fetch generative content from AI using React Query mutation
 * @param options - Additional React Query mutation options
 * @returns Mutation result with data, isLoading, error, mutate, etc.
 */
export function useGenerativeContent(
  options?: Omit<UseMutationOptions<string, Error, string, unknown>, 'mutationFn'>,
) {
  return useMutation<string, Error, string>({
    ...options,
    mutationFn: async (prompt: string) => {
      try {
        return await fetchGenerativeContent(prompt);
      } catch (error) {
        throw error instanceof Error
          ? error
          : new Error(typeof error === 'string' ? error : 'AI request failed');
      }
    },
  });
}
