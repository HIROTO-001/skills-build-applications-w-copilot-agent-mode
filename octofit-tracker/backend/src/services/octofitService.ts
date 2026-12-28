import { Activity, Team, User, Workout } from '../models/index.js';
import { Types } from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw Object.assign(new Error('Activity input must be an object'), { status: 400 });
  }

  const { userId, teamId, type, minutes, occurredAt } = input as Record<string, unknown>;
  if (
    typeof userId !== 'string' ||
    !Types.ObjectId.isValid(userId) ||
    typeof teamId !== 'string' ||
    !Types.ObjectId.isValid(teamId) ||
    typeof type !== 'string' ||
    !type.trim() ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw Object.assign(new Error('Activity input is invalid'), { status: 400 });
  }

  const [userExists, teamExists] = await Promise.all([
    User.exists({ _id: userId }),
    Team.exists({ _id: teamId }),
  ]);
  if (!userExists || !teamExists) {
    throw Object.assign(new Error('Activity user or team was not found'), { status: 404 });
  }

  if (occurredAt !== undefined && typeof occurredAt !== 'string') {
    throw Object.assign(new Error('Activity occurredAt is invalid'), { status: 400 });
  }
  const activityDate = occurredAt === undefined ? new Date() : new Date(occurredAt);
  if (Number.isNaN(activityDate.getTime())) {
    throw Object.assign(new Error('Activity occurredAt is invalid'), { status: 400 });
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: activityDate,
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw Object.assign(new Error('Team input must be an object'), { status: 400 });
  }

  const { name, mascot, members } = input as Record<string, unknown>;
  if (typeof name !== 'string' || !name.trim() || typeof mascot !== 'string' || !mascot.trim()) {
    throw Object.assign(new Error('Team name and mascot are required'), { status: 400 });
  }

  const memberIds: string[] = [];
  if (members !== undefined) {
    if (!Array.isArray(members)) {
      throw Object.assign(new Error('Team members must be an array'), { status: 400 });
    }
    for (const memberId of members) {
      if (typeof memberId !== 'string' || !Types.ObjectId.isValid(memberId)) {
        throw Object.assign(new Error('Team member ID is invalid'), { status: 400 });
      }
      memberIds.push(memberId);
    }
  }

  const existingMembers = await User.countDocuments({ _id: { $in: memberIds } });
  if (existingMembers !== new Set(memberIds).size) {
    throw Object.assign(new Error('Team member was not found'), { status: 404 });
  }

  return Team.create({ name: name.trim(), mascot: mascot.trim(), members: memberIds });
}

export async function getLeaderboard() {
  const teams = await Team.aggregate<{ teamName: string; totalPoints: number }>([
    {
      $lookup: {
        from: Activity.collection.name,
        localField: '_id',
        foreignField: 'team',
        as: 'activities',
      },
    },
    {
      $project: {
        _id: 0,
        teamName: '$name',
        totalPoints: { $sum: '$activities.points' },
      },
    },
    { $sort: { totalPoints: -1, teamName: 1 } },
  ]);

  return teams.map(({ teamName, totalPoints }, index) => ({
    teamName,
    totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User was not found'), { status: 404 });
  }

  const [activities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);

  const focusForActivity = (type: string) => {
    const activityType = type.toLowerCase();
    if (['run', 'running', 'cycle', 'cycling', 'walk', 'walking', 'swim', 'swimming'].includes(activityType)) {
      return 'endurance';
    }
    return activityType;
  };
  const goal = user.fitnessGoal.toLowerCase();
  const rankedWorkouts = workouts
    .map((workout) => {
      const matchingActivities = activities.filter(
        (activity) => focusForActivity(activity.type) === workout.focus.toLowerCase(),
      );
      const goalMatches = workout.focus.toLowerCase() === goal;
      return {
        workout,
        matchingActivities,
        score: matchingActivities.length + (goalMatches ? 1 : 0),
      };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        String(left.workout.title ?? '').localeCompare(String(right.workout.title ?? '')),
    );

  const bestMatch = rankedWorkouts[0];
  if (!bestMatch) return [];

  const recentMatch = bestMatch.matchingActivities[0];
  const reason = recentMatch
    ? `Matches your ${recentMatch.type} activity and ${user.fitnessGoal} fitness goal.`
    : bestMatch.workout.focus.toLowerCase() === goal
      ? `Matches your ${user.fitnessGoal} fitness goal and recent activity.`
      : `Complements your recent ${activities[0]?.type ?? 'activity'} activity.`;

  return [{ ...bestMatch.workout, reason }];
}

export { User };
