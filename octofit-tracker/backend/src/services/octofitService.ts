import { Activity, Team, User, Workout } from '../models/index.js';
import { Types } from 'mongoose';

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw badRequest('Invalid activity input');

  const { userId, teamId, type, minutes } = input as Record<string, unknown>;

  if (!isObjectId(userId) || !isObjectId(teamId)) throw badRequest('Invalid activity input');
  if (typeof type !== 'string' || !type.trim() || typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw badRequest('Invalid activity input');
  }

  const [userExists, teamExists] = await Promise.all([
    User.exists({ _id: new Types.ObjectId(userId) }),
    Team.exists({ _id: new Types.ObjectId(teamId) }),
  ]);
  if (!userExists || !teamExists) throw badRequest('Activity user and team must exist');

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw badRequest('Invalid team input');

  const { name, mascot, members } = input as Record<string, unknown>;
  if (typeof name !== 'string' || !name.trim()) throw badRequest('Team name is required');
  if (typeof mascot !== 'string' || !mascot.trim()) throw badRequest('Team mascot is required');
  if (members !== undefined && (!Array.isArray(members) || !members.every(isObjectId))) {
    throw badRequest('Team members must be user IDs');
  }

  const memberIds = (members ?? []) as string[];
  const existingMembers = await Promise.all(memberIds.map((id) => User.exists({ _id: new Types.ObjectId(id) })));
  if (existingMembers.some((member) => !member)) throw badRequest('Team members must reference existing users');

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
  return teams.map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

  const [recentActivity, workouts] = await Promise.all([
    Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const goalFocus = user.fitnessGoal.trim().toLowerCase();
  const activityType = recentActivity?.type.trim().toLowerCase();
  const activityFocus = activityType
    ? ({ run: 'endurance', running: 'endurance', cycle: 'endurance', cycling: 'endurance', bike: 'endurance', walk: 'endurance', walking: 'endurance' } as Record<string, string>)[activityType] ?? activityType
    : undefined;
  const matchingGoal = workouts.some((workout) => workout.focus.toLowerCase() === goalFocus);
  const focus = matchingGoal ? goalFocus : activityFocus;
  if (!focus) return [];

  const reason = focus === goalFocus
    ? recentActivity
      ? `Recommended for your ${user.fitnessGoal} goal and recent ${recentActivity.type} activity.`
      : `Recommended for your ${user.fitnessGoal} goal.`
    : `Recommended based on your recent ${recentActivity?.type} activity.`;

  return workouts
    .filter((workout) => workout.focus.toLowerCase() === focus)
    .map((workout) => ({ ...workout, reason }));
}

export { User };
