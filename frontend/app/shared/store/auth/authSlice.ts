import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthState {
  authed: boolean | null;
}

const initialState: AuthState = { authed: null };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthed(state, action: PayloadAction<boolean | null>) {
      state.authed = action.payload;
    },
  },
});

export const { setAuthed } = authSlice.actions;
export default authSlice.reducer;
