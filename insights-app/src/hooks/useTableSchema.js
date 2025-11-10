import { useQuery } from "@tanstack/react-query";

/**
 * Custom hook to fetch and cache table schema suggestions
 * @param {string} tableName - The name of the table to fetch schema for
 * @returns {Object} Query result with data, isLoading, error, etc.
 */
export const useTableSchema = (tableName) => {
    return useQuery({
        queryKey: ["tableSchema", tableName],
        queryFn: async () => {
            const apiUrl =
                import.meta.env.VITE_API_URL || "http://localhost:8000";
            const response = await fetch(`${apiUrl}/schema`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    table_name: tableName,
                    user_id: "default_user",
                    session_id: "default_session",
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to fetch table schema");
            }

            const data = await response.json();
            const parsedResponse = JSON.parse(data.response);

            return {
                suggestions: parsedResponse.sample_queries || [],
                tableName,
            };
        },
        enabled: !!tableName, // Only run query if tableName is provided
        staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
        cacheTime: 10 * 60 * 1000, // Keep unused data in cache for 10 minutes
        retry: 2, // Retry failed requests twice
    });
};
