import { requestClient } from '#/api/request';

export namespace MemberSignInConfigApi {
  export interface Reward {
    id?: number;
    continuousDay: number;
    point: number;
    experience: number;
    claimLimit: number;
    status: number;
  }

  export interface SignInRule {
    id?: number;
    mode: number;
    cycleType: number;
    cycleDays?: number;
    dailyPoint: number;
    dailyExperience: number;
    ruleDescription?: string;
    entryEnabled: number;
    status: number;
    rewards: Reward[];
  }
}

export function getSignInRule() {
  return requestClient.get<MemberSignInConfigApi.SignInRule | null>(
    '/member/sign-in/rule/get',
  );
}

export function saveSignInRule(data: MemberSignInConfigApi.SignInRule) {
  return requestClient.post('/member/sign-in/rule/save', data);
}
