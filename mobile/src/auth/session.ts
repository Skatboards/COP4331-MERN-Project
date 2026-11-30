import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'sweeple-token';

function storageError(action: string, error: unknown): Error {
  const problem = error instanceof Error ? error.message : String(error);
  return new Error(`Could not ${action} the secure session: ${problem}`);
}

export async function loadToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    throw storageError('read', error);
  }
}

export async function saveToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (error) {
    throw storageError('save', error);
  }
}

export async function clearToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    throw storageError('clear', error);
  }
}
