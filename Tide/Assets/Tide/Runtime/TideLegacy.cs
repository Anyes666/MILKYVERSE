namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // All interactions stay in the current field. Checkpoint before showing
        // a choice so a failed write cannot strand a player after a reward.
        void ReadHere()
        {
            Guard();
            if(!saveAllowed||!RecordHome(exact:true)||!Save()){Note("本次无法保存，已留在原地",4.5f);return;}
            if(Inside||!AtOriginal||page!=Page.Play||!atTable&&closest==null)return;
            MeasureAddress("journal",atTable?"camp":closest.id);
            OpenJourney(atTable?null:closest);
        }
    }
}
