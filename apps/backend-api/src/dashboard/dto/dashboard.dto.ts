import { Transform } from "class-transformer";
import { IsIn } from "class-validator";

export class DashboardOverviewQueryDto {
  @Transform(({ value }) => (value === undefined ? 30 : Number(value)))
  @IsIn([7, 30, 90])
  range = 30;
}
