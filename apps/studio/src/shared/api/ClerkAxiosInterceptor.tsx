import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { apiClient } from '@/shared/api/apiClient';

export function ClerkAxiosInterceptor({
  children,
}: {
  children: React.ReactNode;
}) {
  const { getToken, isLoaded } = useAuth();
  const getTokenRef = useRef(getToken);
  const [isInterceptorReady, setIsInterceptorReady] = useState(false);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    const requestInterceptor = apiClient.interceptors.request.use(
      async (config) => {
        try {
          const token = await getTokenRef.current();
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (error) {
          console.error('Error inyectando token de Clerk:', error);
        }
        return config;
      },
      (error) => Promise.reject(error),
    );

    setIsInterceptorReady(true);

    return () => {
      apiClient.interceptors.request.eject(requestInterceptor);
    };
  }, []);

  if (!isLoaded || !isInterceptorReady) {
    return null;
  }

  return <>{children}</>;
}
