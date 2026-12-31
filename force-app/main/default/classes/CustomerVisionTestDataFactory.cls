/**
 * Test data for the Customer Vision feature.
 * DML runs in system mode because the feature's permission sets are delivered separately.
 */
@isTest
public class CustomerVisionTestDataFactory {
  private static final List<String> VISION_FIELDS = new List<String>{
    'Customer_Name__c',
    'Description__c',
    'Email__c',
    'Phone__c'
  };

  /**
   * @param alias Short alias, also used to build a unique username.
   * @param grantAccess True to give read access to Account and Customer Vision.
   * @return An inserted user on the Minimum Access - Salesforce profile.
   */
  public static User createUser(String alias, Boolean grantAccess) {
    Profile minimumAccess = [
      SELECT Id
      FROM Profile
      WHERE Name = 'Minimum Access - Salesforce'
      WITH SYSTEM_MODE
      LIMIT 1
    ];
    String uniqueName =
      alias +
      System.currentTimeMillis() +
      '@customervision.example.com';
    User testUser = new User(
      Alias = alias,
      Email = uniqueName,
      Username = uniqueName,
      LastName = alias,
      ProfileId = minimumAccess.Id,
      TimeZoneSidKey = 'GMT',
      LocaleSidKey = 'en_US',
      EmailEncodingKey = 'UTF-8',
      LanguageLocaleKey = 'en_US'
    );
    System.runAs(new User(Id = UserInfo.getUserId())) {
      insert as system testUser;
      if (grantAccess) {
        grantReadAccess(testUser.Id, alias);
      }
    }
    return testUser;
  }

  /**
   * @param alias Short alias, also used to build a unique username.
   * @param permissionSetName Developer name of a deployed permission set.
   * @return A Minimum Access - Salesforce user assigned that permission set.
   */
  public static User createUserWithPermissionSet(
    String alias,
    String permissionSetName
  ) {
    User testUser = createUser(alias, false);
    PermissionSet permissionSet = [
      SELECT Id
      FROM PermissionSet
      WHERE Name = :permissionSetName
      WITH SYSTEM_MODE
      LIMIT 1
    ];
    System.runAs(new User(Id = UserInfo.getUserId())) {
      insert as system new PermissionSetAssignment(
        AssigneeId = testUser.Id,
        PermissionSetId = permissionSet.Id
      );
    }
    return testUser;
  }

  /**
   * @param names Account names.
   * @param ownerId Record owner.
   * @return The inserted Accounts, in the order of the names.
   */
  public static List<Account> createAccounts(List<String> names, Id ownerId) {
    List<Account> accounts = new List<Account>();
    for (String name : names) {
      accounts.add(new Account(Name = name, OwnerId = ownerId));
    }
    insert as system accounts;
    return accounts;
  }

  /**
   * @param accountId Parent Account.
   * @param ownerId Record owner.
   * @param count Number of records.
   * @return The inserted Customer Vision records.
   */
  public static List<Customer_Vision__c> createVisions(
    Id accountId,
    Id ownerId,
    Integer count
  ) {
    List<Customer_Vision__c> visions = new List<Customer_Vision__c>();
    for (Integer index = 0; index < count; index++) {
      visions.add(
        new Customer_Vision__c(
          Account__c = accountId,
          OwnerId = ownerId,
          Customer_Name__c = 'Customer ' + index,
          Description__c = 'Vision ' + index,
          Email__c = 'customer' + index + '@example.com'
        )
      );
    }
    insert as system visions;
    return visions;
  }

  private static void grantReadAccess(Id userId, String alias) {
    PermissionSet permissionSet = new PermissionSet(
      Name = 'CV_Test_' + alias + System.currentTimeMillis(),
      Label = 'CV Test ' + alias
    );
    insert as system permissionSet;

    List<SObject> grants = new List<SObject>();
    for (
      String objectName : new List<String>{ 'Account', 'Customer_Vision__c' }
    ) {
      grants.add(
        new ObjectPermissions(
          ParentId = permissionSet.Id,
          SObjectType = objectName,
          PermissionsRead = true
        )
      );
    }
    for (String fieldName : VISION_FIELDS) {
      grants.add(
        new FieldPermissions(
          ParentId = permissionSet.Id,
          SObjectType = 'Customer_Vision__c',
          Field = 'Customer_Vision__c.' + fieldName,
          PermissionsRead = true
        )
      );
    }
    insert as system grants;
    insert as system new PermissionSetAssignment(
      AssigneeId = userId,
      PermissionSetId = permissionSet.Id
    );
  }
}
