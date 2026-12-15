import { createSlice } from "@reduxjs/toolkit";

const getInitialBranch = () => {
  if (typeof window === "undefined") return { activeBranch: null, activeBranchId: null };
  try {
    const storedId = localStorage.getItem("tms_active_branch_id");
    const storedObj = localStorage.getItem("tms_active_branch");
    return {
      activeBranchId: storedId || null,
      activeBranch: storedObj ? JSON.parse(storedObj) : null,
    };
  } catch (e) {
    return { activeBranch: null, activeBranchId: null };
  }
};

const { activeBranch, activeBranchId } = getInitialBranch();

const initialState = {
  branches: [],
  activeBranch,
  activeBranchId,
  loading: false,
};

const branchSlice = createSlice({
  name: "branch",
  initialState,
  reducers: {
    setBranches: (state, action) => {
      const list = Array.isArray(action.payload) ? action.payload : [];
      state.branches = list;

      if (list.length === 0) {
        state.activeBranch = null;
        state.activeBranchId = null;
        return;
      }

      // Check localStorage first if activeBranchId is null (e.g. after Next.js SSR hydration)
      let currentId = state.activeBranchId;
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("tms_active_branch_id");
          if (stored) currentId = stored;
        } catch (e) {}
      }

      // Check if currentId matches any branch in list
      const matched = currentId
        ? list.find((b) => b._id === currentId)
        : null;

      const target = matched || list.find((b) => b.isHeadOffice) || list[0];

      // Only update activeBranch reference if the branch ID actually changed
      // This prevents unnecessary re-renders and loading flickers across the entire app
      if (!state.activeBranch || state.activeBranch._id !== target._id) {
        state.activeBranch = target;
        state.activeBranchId = target._id;

        if (typeof window !== "undefined" && target) {
          try {
            localStorage.setItem("tms_active_branch_id", target._id);
            localStorage.setItem("tms_active_branch", JSON.stringify(target));
          } catch (e) {}
        }
      }
    },

    setActiveBranch: (state, action) => {
      const branch = action.payload;
      if (!branch) return;
      if (state.activeBranch?._id === branch._id) return; // Prevent duplicate state churn

      state.activeBranch = branch;
      state.activeBranchId = branch._id;

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("tms_active_branch_id", branch._id);
          localStorage.setItem("tms_active_branch", JSON.stringify(branch));
          // Dispatch custom event so any non-react or deep listener can react
          window.dispatchEvent(new CustomEvent("tms:branchChange", { detail: branch }));
        } catch (e) {}
      }
    },

    clearBranchState: (state) => {
      state.branches = [];
      state.activeBranch = null;
      state.activeBranchId = null;
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem("tms_active_branch_id");
          localStorage.removeItem("tms_active_branch");
        } catch (e) {}
      }
    },
  },
});

export const { setBranches, setActiveBranch, clearBranchState } = branchSlice.actions;

export const selectBranches = (state) => state.branch?.branches || [];
export const selectActiveBranch = (state) => state.branch?.activeBranch || null;
export const selectActiveBranchId = (state) => state.branch?.activeBranchId || null;

export default branchSlice.reducer;
