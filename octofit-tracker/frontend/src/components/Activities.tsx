import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Activity = {
  type: string;
  minutes: number;
  points: number;
};

type ActivitiesResponse = {
  activities: Activity[];
};

export default function Activities() {
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<ActivitiesResponse>('/api/activities')
      .then((data) => setActivities(data.activities))
      .catch(() => setError('Unable to load activities.'));
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Activities</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : activities === null ? (
          <p role="status">Loading activities...</p>
        ) : activities.length === 0 ? (
          <p>No activities found.</p>
        ) : (
          <ul>
            {activities.map((activity, index) => (
              <li key={`${activity.type}-${activity.minutes}-${index}`}>
                {activity.type} - {activity.minutes} minutes - {activity.points} points
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
