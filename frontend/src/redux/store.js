import { configureStore, createSlice } from '@reduxjs/toolkit';
const auth = createSlice({
  name: 'auth',
  initialState: { user: null },
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
    },
  },
});
export const { setUser } = auth.actions;
export default configureStore({ reducer: { auth: auth.reducer } });
