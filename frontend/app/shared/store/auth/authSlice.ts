import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_TIMEZONE } from '../../helpers/date';

export interface AuthState {
  authed: boolean | null;
  timezone: string;
}

const initialState: AuthState = { authed: null, timezone: DEFAULT_TIMEZONE };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<{ timezone: string } | null>) {
      state.authed = action.payload !== null;
      state.timezone = action.payload?.timezone ?? DEFAULT_TIMEZONE;
    },
  },
});

export const { setSession } = authSlice.actions;
export default authSlice.reducer;
