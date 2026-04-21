import React, { useEffect, useState, useRef } from "react";

export default function OptionsDisplay({ pollMs = 2000, showOnlyGoalValue = false }) {
  const [goal, setGoal] = useState("");
  const [fetched, setFetched] = useState(false);
  const pollRef = useRef(null);

  async function fetchGoalOnce() {
    try {
      const res = await fetch("/api/goal-txt");
      if (!res.ok) {
        console.error("Failed to fetch selected goal:", res.status);
        return;
      }
      const goal_text = await res.text();
      setGoal(goal_text);
      setFetched(true);
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    } catch (e) {
      console.error("fetchGoalOnce error", e);
    }
  }

  useEffect(() => {
    fetchGoalOnce();
    pollRef.current = setInterval(fetchGoalOnce, pollMs);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []); // run once

  return (
    <div>
      {fetched
        ? showOnlyGoalValue
          ? <>{goal}</>
          : <div>Selected Goal : {goal}</div>
        : <div>Select a goal to proceed with analysis.</div>
      }
    </div>
  );
}